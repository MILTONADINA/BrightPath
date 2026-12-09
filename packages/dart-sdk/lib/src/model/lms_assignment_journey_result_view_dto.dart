//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_result_view_dto.g.dart';

/// LmsAssignmentJourneyResultViewDto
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
@BuiltValue()
abstract class LmsAssignmentJourneyResultViewDto
    implements
        Built<
          LmsAssignmentJourneyResultViewDto,
          LmsAssignmentJourneyResultViewDtoBuilder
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
  LmsAssignmentJourneyResultViewDtoStateEnum get state;
  // enum stateEnum {  DRAFT,  RETURNED,  PUBLISHED,  };

  @BuiltValueField(wireName: r'supersedesId')
  String? get supersedesId;

  @BuiltValueField(wireName: r'deliveryState')
  LmsAssignmentJourneyResultViewDtoDeliveryStateEnum get deliveryState;
  // enum deliveryStateEnum {  PENDING,  PROVIDER_ACCEPTED,  DELIVERED,  FAILED,  INDETERMINATE,  };

  @BuiltValueField(wireName: r'createdAt')
  DateTime get createdAt;

  LmsAssignmentJourneyResultViewDto._();

  factory LmsAssignmentJourneyResultViewDto([
    void updates(LmsAssignmentJourneyResultViewDtoBuilder b),
  ]) = _$LmsAssignmentJourneyResultViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyResultViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyResultViewDto> get serializer =>
      _$LmsAssignmentJourneyResultViewDtoSerializer();
}

class _$LmsAssignmentJourneyResultViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyResultViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyResultViewDto,
    _$LmsAssignmentJourneyResultViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyResultViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyResultViewDto object, {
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
      specifiedType: const FullType(LmsAssignmentJourneyResultViewDtoStateEnum),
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
        LmsAssignmentJourneyResultViewDtoDeliveryStateEnum,
      ),
    );
    yield r'createdAt';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyResultViewDto object, {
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
    required LmsAssignmentJourneyResultViewDtoBuilder result,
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
                      LmsAssignmentJourneyResultViewDtoStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyResultViewDtoStateEnum;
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
                      LmsAssignmentJourneyResultViewDtoDeliveryStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyResultViewDtoDeliveryStateEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyResultViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyResultViewDtoBuilder();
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

class LmsAssignmentJourneyResultViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const LmsAssignmentJourneyResultViewDtoStateEnum DRAFT =
      _$lmsAssignmentJourneyResultViewDtoStateEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'RETURNED')
  static const LmsAssignmentJourneyResultViewDtoStateEnum RETURNED =
      _$lmsAssignmentJourneyResultViewDtoStateEnum_RETURNED;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const LmsAssignmentJourneyResultViewDtoStateEnum PUBLISHED =
      _$lmsAssignmentJourneyResultViewDtoStateEnum_PUBLISHED;

  static Serializer<LmsAssignmentJourneyResultViewDtoStateEnum>
  get serializer => _$lmsAssignmentJourneyResultViewDtoStateEnumSerializer;

  const LmsAssignmentJourneyResultViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsAssignmentJourneyResultViewDtoStateEnum> get values =>
      _$lmsAssignmentJourneyResultViewDtoStateEnumValues;
  static LmsAssignmentJourneyResultViewDtoStateEnum valueOf(String name) =>
      _$lmsAssignmentJourneyResultViewDtoStateEnumValueOf(name);
}

class LmsAssignmentJourneyResultViewDtoDeliveryStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const LmsAssignmentJourneyResultViewDtoDeliveryStateEnum PENDING =
      _$lmsAssignmentJourneyResultViewDtoDeliveryStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'PROVIDER_ACCEPTED')
  static const LmsAssignmentJourneyResultViewDtoDeliveryStateEnum
  PROVIDER_ACCEPTED =
      _$lmsAssignmentJourneyResultViewDtoDeliveryStateEnum_PROVIDER_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'DELIVERED')
  static const LmsAssignmentJourneyResultViewDtoDeliveryStateEnum DELIVERED =
      _$lmsAssignmentJourneyResultViewDtoDeliveryStateEnum_DELIVERED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const LmsAssignmentJourneyResultViewDtoDeliveryStateEnum FAILED =
      _$lmsAssignmentJourneyResultViewDtoDeliveryStateEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const LmsAssignmentJourneyResultViewDtoDeliveryStateEnum
  INDETERMINATE =
      _$lmsAssignmentJourneyResultViewDtoDeliveryStateEnum_INDETERMINATE;

  static Serializer<LmsAssignmentJourneyResultViewDtoDeliveryStateEnum>
  get serializer =>
      _$lmsAssignmentJourneyResultViewDtoDeliveryStateEnumSerializer;

  const LmsAssignmentJourneyResultViewDtoDeliveryStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyResultViewDtoDeliveryStateEnum>
  get values => _$lmsAssignmentJourneyResultViewDtoDeliveryStateEnumValues;
  static LmsAssignmentJourneyResultViewDtoDeliveryStateEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyResultViewDtoDeliveryStateEnumValueOf(name);
}
