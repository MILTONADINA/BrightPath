//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_learner_result_dto.g.dart';

/// LmsAssignmentJourneyLearnerResultDto
///
/// Properties:
/// * [resultId]
/// * [resultVersion]
/// * [score] - Exact decimal string
/// * [feedback]
/// * [state]
/// * [supersedesId]
/// * [deliveryState]
/// * [createdAt]
/// * [readAt]
@BuiltValue()
abstract class LmsAssignmentJourneyLearnerResultDto
    implements
        Built<
          LmsAssignmentJourneyLearnerResultDto,
          LmsAssignmentJourneyLearnerResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'resultId')
  String get resultId;

  @BuiltValueField(wireName: r'resultVersion')
  int get resultVersion;

  /// Exact decimal string
  @BuiltValueField(wireName: r'score')
  String get score;

  @BuiltValueField(wireName: r'feedback')
  String? get feedback;

  @BuiltValueField(wireName: r'state')
  LmsAssignmentJourneyLearnerResultDtoStateEnum get state;
  // enum stateEnum {  DRAFT,  RETURNED,  PUBLISHED,  };

  @BuiltValueField(wireName: r'supersedesId')
  String? get supersedesId;

  @BuiltValueField(wireName: r'deliveryState')
  LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum get deliveryState;
  // enum deliveryStateEnum {  PENDING,  PROVIDER_ACCEPTED,  DELIVERED,  FAILED,  INDETERMINATE,  };

  @BuiltValueField(wireName: r'createdAt')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'readAt')
  DateTime? get readAt;

  LmsAssignmentJourneyLearnerResultDto._();

  factory LmsAssignmentJourneyLearnerResultDto([
    void updates(LmsAssignmentJourneyLearnerResultDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLearnerResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLearnerResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLearnerResultDto> get serializer =>
      _$LmsAssignmentJourneyLearnerResultDtoSerializer();
}

class _$LmsAssignmentJourneyLearnerResultDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLearnerResultDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLearnerResultDto,
    _$LmsAssignmentJourneyLearnerResultDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLearnerResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLearnerResultDto object, {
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
    yield r'score';
    yield serializers.serialize(
      object.score,
      specifiedType: const FullType(String),
    );
    yield r'feedback';
    yield object.feedback == null
        ? null
        : serializers.serialize(
            object.feedback,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LmsAssignmentJourneyLearnerResultDtoStateEnum,
      ),
    );
    yield r'supersedesId';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'deliveryState';
    yield serializers.serialize(
      object.deliveryState,
      specifiedType: const FullType(
        LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum,
      ),
    );
    yield r'createdAt';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'readAt';
    yield object.readAt == null
        ? null
        : serializers.serialize(
            object.readAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLearnerResultDto object, {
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
    required LmsAssignmentJourneyLearnerResultDtoBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.feedback = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLearnerResultDtoStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLearnerResultDtoStateEnum;
          result.state = valueDes;
          break;
        case r'supersedesId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'deliveryState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum;
          result.deliveryState = valueDes;
          break;
        case r'createdAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'readAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.readAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLearnerResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLearnerResultDtoBuilder();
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

class LmsAssignmentJourneyLearnerResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const LmsAssignmentJourneyLearnerResultDtoStateEnum DRAFT =
      _$lmsAssignmentJourneyLearnerResultDtoStateEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'RETURNED')
  static const LmsAssignmentJourneyLearnerResultDtoStateEnum RETURNED =
      _$lmsAssignmentJourneyLearnerResultDtoStateEnum_RETURNED;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const LmsAssignmentJourneyLearnerResultDtoStateEnum PUBLISHED =
      _$lmsAssignmentJourneyLearnerResultDtoStateEnum_PUBLISHED;

  static Serializer<LmsAssignmentJourneyLearnerResultDtoStateEnum>
  get serializer => _$lmsAssignmentJourneyLearnerResultDtoStateEnumSerializer;

  const LmsAssignmentJourneyLearnerResultDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLearnerResultDtoStateEnum> get values =>
      _$lmsAssignmentJourneyLearnerResultDtoStateEnumValues;
  static LmsAssignmentJourneyLearnerResultDtoStateEnum valueOf(String name) =>
      _$lmsAssignmentJourneyLearnerResultDtoStateEnumValueOf(name);
}

class LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum PENDING =
      _$lmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'PROVIDER_ACCEPTED')
  static const LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum
  PROVIDER_ACCEPTED =
      _$lmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum_PROVIDER_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'DELIVERED')
  static const LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum DELIVERED =
      _$lmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum_DELIVERED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum FAILED =
      _$lmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum
  INDETERMINATE =
      _$lmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum_INDETERMINATE;

  static Serializer<LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum>
  get serializer =>
      _$lmsAssignmentJourneyLearnerResultDtoDeliveryStateEnumSerializer;

  const LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum>
  get values => _$lmsAssignmentJourneyLearnerResultDtoDeliveryStateEnumValues;
  static LmsAssignmentJourneyLearnerResultDtoDeliveryStateEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyLearnerResultDtoDeliveryStateEnumValueOf(name);
}
