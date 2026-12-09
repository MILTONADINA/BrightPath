//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_check_in_dto.g.dart';

/// AlumniMentorshipCheckInDto
///
/// Properties:
/// * [intentId]
/// * [status]
/// * [occurredAt]
@BuiltValue()
abstract class AlumniMentorshipCheckInDto
    implements
        Built<AlumniMentorshipCheckInDto, AlumniMentorshipCheckInDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'status')
  AlumniMentorshipCheckInDtoStatusEnum get status;
  // enum statusEnum {  OK,  CONCERN,  };

  @BuiltValueField(wireName: r'occurred_at')
  String get occurredAt;

  AlumniMentorshipCheckInDto._();

  factory AlumniMentorshipCheckInDto([
    void updates(AlumniMentorshipCheckInDtoBuilder b),
  ]) = _$AlumniMentorshipCheckInDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipCheckInDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipCheckInDto> get serializer =>
      _$AlumniMentorshipCheckInDtoSerializer();
}

class _$AlumniMentorshipCheckInDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipCheckInDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipCheckInDto,
    _$AlumniMentorshipCheckInDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipCheckInDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipCheckInDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AlumniMentorshipCheckInDtoStatusEnum),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipCheckInDto object, {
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
    required AlumniMentorshipCheckInDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipCheckInDtoStatusEnum,
                    ),
                  )
                  as AlumniMentorshipCheckInDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.occurredAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipCheckInDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipCheckInDtoBuilder();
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

class AlumniMentorshipCheckInDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OK')
  static const AlumniMentorshipCheckInDtoStatusEnum OK =
      _$alumniMentorshipCheckInDtoStatusEnum_OK;
  @BuiltValueEnumConst(wireName: r'CONCERN')
  static const AlumniMentorshipCheckInDtoStatusEnum CONCERN =
      _$alumniMentorshipCheckInDtoStatusEnum_CONCERN;

  static Serializer<AlumniMentorshipCheckInDtoStatusEnum> get serializer =>
      _$alumniMentorshipCheckInDtoStatusEnumSerializer;

  const AlumniMentorshipCheckInDtoStatusEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipCheckInDtoStatusEnum> get values =>
      _$alumniMentorshipCheckInDtoStatusEnumValues;
  static AlumniMentorshipCheckInDtoStatusEnum valueOf(String name) =>
      _$alumniMentorshipCheckInDtoStatusEnumValueOf(name);
}
