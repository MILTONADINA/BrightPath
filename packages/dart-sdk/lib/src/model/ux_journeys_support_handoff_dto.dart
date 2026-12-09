//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ux_journeys_support_handoff_dto.g.dart';

/// UxJourneysSupportHandoffDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [subjectKind]
/// * [subjectRef]
/// * [minimumDataRef]
/// * [state]
/// * [version]
/// * [intentId]
/// * [openedBy]
/// * [openedAt]
/// * [reconciledAt]
/// * [unreconciledAgeSeconds] - Signal unreconciled_handoff_age, seconds
@BuiltValue()
abstract class UxJourneysSupportHandoffDto
    implements
        Built<UxJourneysSupportHandoffDto, UxJourneysSupportHandoffDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_kind')
  UxJourneysSupportHandoffDtoSubjectKindEnum get subjectKind;
  // enum subjectKindEnum {  payment_query,  attendance_query,  grade_query,  account_access,  record_correction_request,  other,  };

  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  @BuiltValueField(wireName: r'minimum_data_ref')
  String get minimumDataRef;

  @BuiltValueField(wireName: r'state')
  UxJourneysSupportHandoffDtoStateEnum get state;
  // enum stateEnum {  OPEN,  IN_PROGRESS,  RECONCILED,  CLOSED,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'opened_by')
  String get openedBy;

  @BuiltValueField(wireName: r'opened_at')
  DateTime get openedAt;

  @BuiltValueField(wireName: r'reconciled_at')
  DateTime? get reconciledAt;

  /// Signal unreconciled_handoff_age, seconds
  @BuiltValueField(wireName: r'unreconciled_age_seconds')
  num get unreconciledAgeSeconds;

  UxJourneysSupportHandoffDto._();

  factory UxJourneysSupportHandoffDto([
    void updates(UxJourneysSupportHandoffDtoBuilder b),
  ]) = _$UxJourneysSupportHandoffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UxJourneysSupportHandoffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UxJourneysSupportHandoffDto> get serializer =>
      _$UxJourneysSupportHandoffDtoSerializer();
}

class _$UxJourneysSupportHandoffDtoSerializer
    implements PrimitiveSerializer<UxJourneysSupportHandoffDto> {
  @override
  final Iterable<Type> types = const [
    UxJourneysSupportHandoffDto,
    _$UxJourneysSupportHandoffDto,
  ];

  @override
  final String wireName = r'UxJourneysSupportHandoffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UxJourneysSupportHandoffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'subject_kind';
    yield serializers.serialize(
      object.subjectKind,
      specifiedType: const FullType(UxJourneysSupportHandoffDtoSubjectKindEnum),
    );
    yield r'subject_ref';
    yield serializers.serialize(
      object.subjectRef,
      specifiedType: const FullType(String),
    );
    yield r'minimum_data_ref';
    yield serializers.serialize(
      object.minimumDataRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(UxJourneysSupportHandoffDtoStateEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'opened_by';
    yield serializers.serialize(
      object.openedBy,
      specifiedType: const FullType(String),
    );
    yield r'opened_at';
    yield serializers.serialize(
      object.openedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reconciled_at';
    yield object.reconciledAt == null
        ? null
        : serializers.serialize(
            object.reconciledAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'unreconciled_age_seconds';
    yield serializers.serialize(
      object.unreconciledAgeSeconds,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UxJourneysSupportHandoffDto object, {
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
    required UxJourneysSupportHandoffDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'subject_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UxJourneysSupportHandoffDtoSubjectKindEnum,
                    ),
                  )
                  as UxJourneysSupportHandoffDtoSubjectKindEnum;
          result.subjectKind = valueDes;
          break;
        case r'subject_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectRef = valueDes;
          break;
        case r'minimum_data_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.minimumDataRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UxJourneysSupportHandoffDtoStateEnum,
                    ),
                  )
                  as UxJourneysSupportHandoffDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'opened_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.openedBy = valueDes;
          break;
        case r'opened_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.openedAt = valueDes;
          break;
        case r'reconciled_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.reconciledAt = valueDes;
          break;
        case r'unreconciled_age_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.unreconciledAgeSeconds = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UxJourneysSupportHandoffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UxJourneysSupportHandoffDtoBuilder();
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

class UxJourneysSupportHandoffDtoSubjectKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'payment_query')
  static const UxJourneysSupportHandoffDtoSubjectKindEnum paymentQuery =
      _$uxJourneysSupportHandoffDtoSubjectKindEnum_paymentQuery;
  @BuiltValueEnumConst(wireName: r'attendance_query')
  static const UxJourneysSupportHandoffDtoSubjectKindEnum attendanceQuery =
      _$uxJourneysSupportHandoffDtoSubjectKindEnum_attendanceQuery;
  @BuiltValueEnumConst(wireName: r'grade_query')
  static const UxJourneysSupportHandoffDtoSubjectKindEnum gradeQuery =
      _$uxJourneysSupportHandoffDtoSubjectKindEnum_gradeQuery;
  @BuiltValueEnumConst(wireName: r'account_access')
  static const UxJourneysSupportHandoffDtoSubjectKindEnum accountAccess =
      _$uxJourneysSupportHandoffDtoSubjectKindEnum_accountAccess;
  @BuiltValueEnumConst(wireName: r'record_correction_request')
  static const UxJourneysSupportHandoffDtoSubjectKindEnum
  recordCorrectionRequest =
      _$uxJourneysSupportHandoffDtoSubjectKindEnum_recordCorrectionRequest;
  @BuiltValueEnumConst(wireName: r'other')
  static const UxJourneysSupportHandoffDtoSubjectKindEnum other =
      _$uxJourneysSupportHandoffDtoSubjectKindEnum_other;

  static Serializer<UxJourneysSupportHandoffDtoSubjectKindEnum>
  get serializer => _$uxJourneysSupportHandoffDtoSubjectKindEnumSerializer;

  const UxJourneysSupportHandoffDtoSubjectKindEnum._(String name) : super(name);

  static BuiltSet<UxJourneysSupportHandoffDtoSubjectKindEnum> get values =>
      _$uxJourneysSupportHandoffDtoSubjectKindEnumValues;
  static UxJourneysSupportHandoffDtoSubjectKindEnum valueOf(String name) =>
      _$uxJourneysSupportHandoffDtoSubjectKindEnumValueOf(name);
}

class UxJourneysSupportHandoffDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const UxJourneysSupportHandoffDtoStateEnum OPEN =
      _$uxJourneysSupportHandoffDtoStateEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'IN_PROGRESS')
  static const UxJourneysSupportHandoffDtoStateEnum IN_PROGRESS =
      _$uxJourneysSupportHandoffDtoStateEnum_IN_PROGRESS;
  @BuiltValueEnumConst(wireName: r'RECONCILED')
  static const UxJourneysSupportHandoffDtoStateEnum RECONCILED =
      _$uxJourneysSupportHandoffDtoStateEnum_RECONCILED;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const UxJourneysSupportHandoffDtoStateEnum CLOSED =
      _$uxJourneysSupportHandoffDtoStateEnum_CLOSED;

  static Serializer<UxJourneysSupportHandoffDtoStateEnum> get serializer =>
      _$uxJourneysSupportHandoffDtoStateEnumSerializer;

  const UxJourneysSupportHandoffDtoStateEnum._(String name) : super(name);

  static BuiltSet<UxJourneysSupportHandoffDtoStateEnum> get values =>
      _$uxJourneysSupportHandoffDtoStateEnumValues;
  static UxJourneysSupportHandoffDtoStateEnum valueOf(String name) =>
      _$uxJourneysSupportHandoffDtoStateEnumValueOf(name);
}
