//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_story_withdrawal_response_dto.g.dart';

/// AlumniStoryWithdrawalResponseDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [publicationsClosed]
@BuiltValue()
abstract class AlumniStoryWithdrawalResponseDto
    implements
        Built<
          AlumniStoryWithdrawalResponseDto,
          AlumniStoryWithdrawalResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  AlumniStoryWithdrawalResponseDtoKindEnum get kind;
  // enum kindEnum {  WITHDRAWN,  CORRECTED,  };

  @BuiltValueField(wireName: r'publications_closed')
  int get publicationsClosed;

  AlumniStoryWithdrawalResponseDto._();

  factory AlumniStoryWithdrawalResponseDto([
    void updates(AlumniStoryWithdrawalResponseDtoBuilder b),
  ]) = _$AlumniStoryWithdrawalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniStoryWithdrawalResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniStoryWithdrawalResponseDto> get serializer =>
      _$AlumniStoryWithdrawalResponseDtoSerializer();
}

class _$AlumniStoryWithdrawalResponseDtoSerializer
    implements PrimitiveSerializer<AlumniStoryWithdrawalResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniStoryWithdrawalResponseDto,
    _$AlumniStoryWithdrawalResponseDto,
  ];

  @override
  final String wireName = r'AlumniStoryWithdrawalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniStoryWithdrawalResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AlumniStoryWithdrawalResponseDtoKindEnum),
    );
    yield r'publications_closed';
    yield serializers.serialize(
      object.publicationsClosed,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniStoryWithdrawalResponseDto object, {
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
    required AlumniStoryWithdrawalResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniStoryWithdrawalResponseDtoKindEnum,
                    ),
                  )
                  as AlumniStoryWithdrawalResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'publications_closed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.publicationsClosed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniStoryWithdrawalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniStoryWithdrawalResponseDtoBuilder();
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

class AlumniStoryWithdrawalResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AlumniStoryWithdrawalResponseDtoKindEnum WITHDRAWN =
      _$alumniStoryWithdrawalResponseDtoKindEnum_WITHDRAWN;
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const AlumniStoryWithdrawalResponseDtoKindEnum CORRECTED =
      _$alumniStoryWithdrawalResponseDtoKindEnum_CORRECTED;

  static Serializer<AlumniStoryWithdrawalResponseDtoKindEnum> get serializer =>
      _$alumniStoryWithdrawalResponseDtoKindEnumSerializer;

  const AlumniStoryWithdrawalResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<AlumniStoryWithdrawalResponseDtoKindEnum> get values =>
      _$alumniStoryWithdrawalResponseDtoKindEnumValues;
  static AlumniStoryWithdrawalResponseDtoKindEnum valueOf(String name) =>
      _$alumniStoryWithdrawalResponseDtoKindEnumValueOf(name);
}
