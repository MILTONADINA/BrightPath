//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_exit_dto.g.dart';

/// AlumniMentorshipExitDto
///
/// Properties:
/// * [intentId]
/// * [mode]
/// * [reasonCode]
@BuiltValue()
abstract class AlumniMentorshipExitDto
    implements Built<AlumniMentorshipExitDto, AlumniMentorshipExitDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'mode')
  AlumniMentorshipExitDtoModeEnum get mode;
  // enum modeEnum {  EXIT,  REASSIGN,  };

  @BuiltValueField(wireName: r'reason_code')
  AlumniMentorshipExitDtoReasonCodeEnum get reasonCode;
  // enum reasonCodeEnum {  PARTICIPANT_WITHDREW,  CONFLICT_FOUND,  ELIGIBILITY_CHANGED,  WINDOW_ENDED,  OTHER,  };

  AlumniMentorshipExitDto._();

  factory AlumniMentorshipExitDto([
    void updates(AlumniMentorshipExitDtoBuilder b),
  ]) = _$AlumniMentorshipExitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipExitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipExitDto> get serializer =>
      _$AlumniMentorshipExitDtoSerializer();
}

class _$AlumniMentorshipExitDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipExitDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipExitDto,
    _$AlumniMentorshipExitDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipExitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipExitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(AlumniMentorshipExitDtoModeEnum),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(AlumniMentorshipExitDtoReasonCodeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipExitDto object, {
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
    required AlumniMentorshipExitDtoBuilder result,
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
        case r'mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipExitDtoModeEnum,
                    ),
                  )
                  as AlumniMentorshipExitDtoModeEnum;
          result.mode = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipExitDtoReasonCodeEnum,
                    ),
                  )
                  as AlumniMentorshipExitDtoReasonCodeEnum;
          result.reasonCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipExitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipExitDtoBuilder();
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

class AlumniMentorshipExitDtoModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EXIT')
  static const AlumniMentorshipExitDtoModeEnum EXIT =
      _$alumniMentorshipExitDtoModeEnum_EXIT;
  @BuiltValueEnumConst(wireName: r'REASSIGN')
  static const AlumniMentorshipExitDtoModeEnum REASSIGN =
      _$alumniMentorshipExitDtoModeEnum_REASSIGN;

  static Serializer<AlumniMentorshipExitDtoModeEnum> get serializer =>
      _$alumniMentorshipExitDtoModeEnumSerializer;

  const AlumniMentorshipExitDtoModeEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipExitDtoModeEnum> get values =>
      _$alumniMentorshipExitDtoModeEnumValues;
  static AlumniMentorshipExitDtoModeEnum valueOf(String name) =>
      _$alumniMentorshipExitDtoModeEnumValueOf(name);
}

class AlumniMentorshipExitDtoReasonCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PARTICIPANT_WITHDREW')
  static const AlumniMentorshipExitDtoReasonCodeEnum PARTICIPANT_WITHDREW =
      _$alumniMentorshipExitDtoReasonCodeEnum_PARTICIPANT_WITHDREW;
  @BuiltValueEnumConst(wireName: r'CONFLICT_FOUND')
  static const AlumniMentorshipExitDtoReasonCodeEnum CONFLICT_FOUND =
      _$alumniMentorshipExitDtoReasonCodeEnum_CONFLICT_FOUND;
  @BuiltValueEnumConst(wireName: r'ELIGIBILITY_CHANGED')
  static const AlumniMentorshipExitDtoReasonCodeEnum ELIGIBILITY_CHANGED =
      _$alumniMentorshipExitDtoReasonCodeEnum_ELIGIBILITY_CHANGED;
  @BuiltValueEnumConst(wireName: r'WINDOW_ENDED')
  static const AlumniMentorshipExitDtoReasonCodeEnum WINDOW_ENDED =
      _$alumniMentorshipExitDtoReasonCodeEnum_WINDOW_ENDED;
  @BuiltValueEnumConst(wireName: r'OTHER')
  static const AlumniMentorshipExitDtoReasonCodeEnum OTHER =
      _$alumniMentorshipExitDtoReasonCodeEnum_OTHER;

  static Serializer<AlumniMentorshipExitDtoReasonCodeEnum> get serializer =>
      _$alumniMentorshipExitDtoReasonCodeEnumSerializer;

  const AlumniMentorshipExitDtoReasonCodeEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipExitDtoReasonCodeEnum> get values =>
      _$alumniMentorshipExitDtoReasonCodeEnumValues;
  static AlumniMentorshipExitDtoReasonCodeEnum valueOf(String name) =>
      _$alumniMentorshipExitDtoReasonCodeEnumValueOf(name);
}
