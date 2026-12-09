//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_legacy_result_response_dto.g.dart';

/// LmsAssignmentJourneyLegacyResultResponseDto
///
/// Properties:
/// * [resultId]
/// * [resultVersion]
/// * [state]
/// * [submissionId]
@BuiltValue()
abstract class LmsAssignmentJourneyLegacyResultResponseDto
    implements
        Built<
          LmsAssignmentJourneyLegacyResultResponseDto,
          LmsAssignmentJourneyLegacyResultResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'resultId')
  String get resultId;

  @BuiltValueField(wireName: r'resultVersion')
  num get resultVersion;

  @BuiltValueField(wireName: r'state')
  LmsAssignmentJourneyLegacyResultResponseDtoStateEnum get state;
  // enum stateEnum {  DRAFT,  RETURNED,  PUBLISHED,  };

  @BuiltValueField(wireName: r'submissionId')
  String? get submissionId;

  LmsAssignmentJourneyLegacyResultResponseDto._();

  factory LmsAssignmentJourneyLegacyResultResponseDto([
    void updates(LmsAssignmentJourneyLegacyResultResponseDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLegacyResultResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLegacyResultResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLegacyResultResponseDto>
  get serializer => _$LmsAssignmentJourneyLegacyResultResponseDtoSerializer();
}

class _$LmsAssignmentJourneyLegacyResultResponseDtoSerializer
    implements
        PrimitiveSerializer<LmsAssignmentJourneyLegacyResultResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLegacyResultResponseDto,
    _$LmsAssignmentJourneyLegacyResultResponseDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLegacyResultResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLegacyResultResponseDto object, {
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
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LmsAssignmentJourneyLegacyResultResponseDtoStateEnum,
      ),
    );
    if (object.submissionId != null) {
      yield r'submissionId';
      yield serializers.serialize(
        object.submissionId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLegacyResultResponseDto object, {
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
    required LmsAssignmentJourneyLegacyResultResponseDtoBuilder result,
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
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.resultVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLegacyResultResponseDtoStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLegacyResultResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'submissionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.submissionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLegacyResultResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLegacyResultResponseDtoBuilder();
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

class LmsAssignmentJourneyLegacyResultResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const LmsAssignmentJourneyLegacyResultResponseDtoStateEnum DRAFT =
      _$lmsAssignmentJourneyLegacyResultResponseDtoStateEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'RETURNED')
  static const LmsAssignmentJourneyLegacyResultResponseDtoStateEnum RETURNED =
      _$lmsAssignmentJourneyLegacyResultResponseDtoStateEnum_RETURNED;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const LmsAssignmentJourneyLegacyResultResponseDtoStateEnum PUBLISHED =
      _$lmsAssignmentJourneyLegacyResultResponseDtoStateEnum_PUBLISHED;

  static Serializer<LmsAssignmentJourneyLegacyResultResponseDtoStateEnum>
  get serializer =>
      _$lmsAssignmentJourneyLegacyResultResponseDtoStateEnumSerializer;

  const LmsAssignmentJourneyLegacyResultResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLegacyResultResponseDtoStateEnum>
  get values => _$lmsAssignmentJourneyLegacyResultResponseDtoStateEnumValues;
  static LmsAssignmentJourneyLegacyResultResponseDtoStateEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyLegacyResultResponseDtoStateEnumValueOf(name);
}
