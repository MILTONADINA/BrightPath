//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_record_result_dto.g.dart';

/// LmsAssignmentJourneyRecordResultDto
///
/// Properties:
/// * [intentId]
/// * [score] - Exact decimal string, at most 2 places
/// * [feedback]
/// * [action]
/// * [baseResultVersion] - Latest result version the grader saw (0 when none)
@BuiltValue()
abstract class LmsAssignmentJourneyRecordResultDto
    implements
        Built<
          LmsAssignmentJourneyRecordResultDto,
          LmsAssignmentJourneyRecordResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Exact decimal string, at most 2 places
  @BuiltValueField(wireName: r'score')
  String get score;

  @BuiltValueField(wireName: r'feedback')
  String? get feedback;

  @BuiltValueField(wireName: r'action')
  LmsAssignmentJourneyRecordResultDtoActionEnum get action;
  // enum actionEnum {  SAVE,  RETURN,  PUBLISH,  };

  /// Latest result version the grader saw (0 when none)
  @BuiltValueField(wireName: r'baseResultVersion')
  num get baseResultVersion;

  LmsAssignmentJourneyRecordResultDto._();

  factory LmsAssignmentJourneyRecordResultDto([
    void updates(LmsAssignmentJourneyRecordResultDtoBuilder b),
  ]) = _$LmsAssignmentJourneyRecordResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyRecordResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyRecordResultDto> get serializer =>
      _$LmsAssignmentJourneyRecordResultDtoSerializer();
}

class _$LmsAssignmentJourneyRecordResultDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyRecordResultDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyRecordResultDto,
    _$LmsAssignmentJourneyRecordResultDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyRecordResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyRecordResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'score';
    yield serializers.serialize(
      object.score,
      specifiedType: const FullType(String),
    );
    if (object.feedback != null) {
      yield r'feedback';
      yield serializers.serialize(
        object.feedback,
        specifiedType: const FullType(String),
      );
    }
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(
        LmsAssignmentJourneyRecordResultDtoActionEnum,
      ),
    );
    yield r'baseResultVersion';
    yield serializers.serialize(
      object.baseResultVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyRecordResultDto object, {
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
    required LmsAssignmentJourneyRecordResultDtoBuilder result,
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
        case r'score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.score = valueDes;
          break;
        case r'feedback':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feedback = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyRecordResultDtoActionEnum,
                    ),
                  )
                  as LmsAssignmentJourneyRecordResultDtoActionEnum;
          result.action = valueDes;
          break;
        case r'baseResultVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseResultVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyRecordResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyRecordResultDtoBuilder();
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

class LmsAssignmentJourneyRecordResultDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAVE')
  static const LmsAssignmentJourneyRecordResultDtoActionEnum SAVE =
      _$lmsAssignmentJourneyRecordResultDtoActionEnum_SAVE;
  @BuiltValueEnumConst(wireName: r'RETURN')
  static const LmsAssignmentJourneyRecordResultDtoActionEnum RETURN =
      _$lmsAssignmentJourneyRecordResultDtoActionEnum_RETURN;
  @BuiltValueEnumConst(wireName: r'PUBLISH')
  static const LmsAssignmentJourneyRecordResultDtoActionEnum PUBLISH =
      _$lmsAssignmentJourneyRecordResultDtoActionEnum_PUBLISH;

  static Serializer<LmsAssignmentJourneyRecordResultDtoActionEnum>
  get serializer => _$lmsAssignmentJourneyRecordResultDtoActionEnumSerializer;

  const LmsAssignmentJourneyRecordResultDtoActionEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyRecordResultDtoActionEnum> get values =>
      _$lmsAssignmentJourneyRecordResultDtoActionEnumValues;
  static LmsAssignmentJourneyRecordResultDtoActionEnum valueOf(String name) =>
      _$lmsAssignmentJourneyRecordResultDtoActionEnumValueOf(name);
}
