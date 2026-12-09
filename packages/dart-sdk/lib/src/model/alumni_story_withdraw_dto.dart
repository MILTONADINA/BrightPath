//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_story_withdraw_dto.g.dart';

/// AlumniStoryWithdrawDto
///
/// Properties:
/// * [intentId]
/// * [kind]
@BuiltValue()
abstract class AlumniStoryWithdrawDto
    implements Built<AlumniStoryWithdrawDto, AlumniStoryWithdrawDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  AlumniStoryWithdrawDtoKindEnum get kind;
  // enum kindEnum {  WITHDRAWN,  CORRECTED,  };

  AlumniStoryWithdrawDto._();

  factory AlumniStoryWithdrawDto([
    void updates(AlumniStoryWithdrawDtoBuilder b),
  ]) = _$AlumniStoryWithdrawDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniStoryWithdrawDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniStoryWithdrawDto> get serializer =>
      _$AlumniStoryWithdrawDtoSerializer();
}

class _$AlumniStoryWithdrawDtoSerializer
    implements PrimitiveSerializer<AlumniStoryWithdrawDto> {
  @override
  final Iterable<Type> types = const [
    AlumniStoryWithdrawDto,
    _$AlumniStoryWithdrawDto,
  ];

  @override
  final String wireName = r'AlumniStoryWithdrawDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniStoryWithdrawDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AlumniStoryWithdrawDtoKindEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniStoryWithdrawDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniStoryWithdrawDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniStoryWithdrawDtoKindEnum,
                    ),
                  )
                  as AlumniStoryWithdrawDtoKindEnum;
          result.kind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniStoryWithdrawDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniStoryWithdrawDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class AlumniStoryWithdrawDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AlumniStoryWithdrawDtoKindEnum WITHDRAWN =
      _$alumniStoryWithdrawDtoKindEnum_WITHDRAWN;
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const AlumniStoryWithdrawDtoKindEnum CORRECTED =
      _$alumniStoryWithdrawDtoKindEnum_CORRECTED;

  static Serializer<AlumniStoryWithdrawDtoKindEnum> get serializer =>
      _$alumniStoryWithdrawDtoKindEnumSerializer;

  const AlumniStoryWithdrawDtoKindEnum._(String name) : super(name);

  static BuiltSet<AlumniStoryWithdrawDtoKindEnum> get values =>
      _$alumniStoryWithdrawDtoKindEnumValues;
  static AlumniStoryWithdrawDtoKindEnum valueOf(String name) =>
      _$alumniStoryWithdrawDtoKindEnumValueOf(name);
}
