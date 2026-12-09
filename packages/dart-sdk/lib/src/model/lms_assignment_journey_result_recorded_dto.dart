//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_result_recorded_dto.g.dart';

/// LmsAssignmentJourneyResultRecordedDto
///
/// Properties:
/// * [resultId]
/// * [resultVersion]
/// * [state]
@BuiltValue()
abstract class LmsAssignmentJourneyResultRecordedDto
    implements
        Built<
          LmsAssignmentJourneyResultRecordedDto,
          LmsAssignmentJourneyResultRecordedDtoBuilder
        > {
  @BuiltValueField(wireName: r'resultId')
  String get resultId;

  @BuiltValueField(wireName: r'resultVersion')
  int get resultVersion;

  @BuiltValueField(wireName: r'state')
  LmsAssignmentJourneyResultRecordedDtoStateEnum get state;
  // enum stateEnum {  DRAFT,  RETURNED,  PUBLISHED,  };

  LmsAssignmentJourneyResultRecordedDto._();

  factory LmsAssignmentJourneyResultRecordedDto([
    void updates(LmsAssignmentJourneyResultRecordedDtoBuilder b),
  ]) = _$LmsAssignmentJourneyResultRecordedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyResultRecordedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyResultRecordedDto> get serializer =>
      _$LmsAssignmentJourneyResultRecordedDtoSerializer();
}

class _$LmsAssignmentJourneyResultRecordedDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyResultRecordedDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyResultRecordedDto,
    _$LmsAssignmentJourneyResultRecordedDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyResultRecordedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyResultRecordedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'resultId';
    yield serializers.serialize(
      object.resultId,
      specifiedType: const FullType(String),
    );
    yield r'resultVersion';
    yield serializers.serialize(
      object.resultVersion,
      specifiedType: const FullType(int),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LmsAssignmentJourneyResultRecordedDtoStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyResultRecordedDto object, {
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
    required LmsAssignmentJourneyResultRecordedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'resultId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resultId = valueDes;
          break;
        case r'resultVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resultVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyResultRecordedDtoStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyResultRecordedDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyResultRecordedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyResultRecordedDtoBuilder();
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

class LmsAssignmentJourneyResultRecordedDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const LmsAssignmentJourneyResultRecordedDtoStateEnum DRAFT =
      _$lmsAssignmentJourneyResultRecordedDtoStateEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'RETURNED')
  static const LmsAssignmentJourneyResultRecordedDtoStateEnum RETURNED =
      _$lmsAssignmentJourneyResultRecordedDtoStateEnum_RETURNED;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const LmsAssignmentJourneyResultRecordedDtoStateEnum PUBLISHED =
      _$lmsAssignmentJourneyResultRecordedDtoStateEnum_PUBLISHED;

  static Serializer<LmsAssignmentJourneyResultRecordedDtoStateEnum>
  get serializer => _$lmsAssignmentJourneyResultRecordedDtoStateEnumSerializer;

  const LmsAssignmentJourneyResultRecordedDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyResultRecordedDtoStateEnum> get values =>
      _$lmsAssignmentJourneyResultRecordedDtoStateEnumValues;
  static LmsAssignmentJourneyResultRecordedDtoStateEnum valueOf(String name) =>
      _$lmsAssignmentJourneyResultRecordedDtoStateEnumValueOf(name);
}
