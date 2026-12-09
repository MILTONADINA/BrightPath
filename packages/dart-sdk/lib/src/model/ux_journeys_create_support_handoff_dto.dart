//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ux_journeys_create_support_handoff_dto.g.dart';

/// UxJourneysCreateSupportHandoffDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [organizationId] - Leaf school (ADR-006)
/// * [subjectKind]
/// * [subjectRef]
/// * [minimumDataRef] - Reference to the minimum identity record (e.g. paper form id)
@BuiltValue()
abstract class UxJourneysCreateSupportHandoffDto
    implements
        Built<
          UxJourneysCreateSupportHandoffDto,
          UxJourneysCreateSupportHandoffDtoBuilder
        > {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_kind')
  UxJourneysCreateSupportHandoffDtoSubjectKindEnum get subjectKind;
  // enum subjectKindEnum {  payment_query,  attendance_query,  grade_query,  account_access,  record_correction_request,  other,  };

  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  /// Reference to the minimum identity record (e.g. paper form id)
  @BuiltValueField(wireName: r'minimum_data_ref')
  String get minimumDataRef;

  UxJourneysCreateSupportHandoffDto._();

  factory UxJourneysCreateSupportHandoffDto([
    void updates(UxJourneysCreateSupportHandoffDtoBuilder b),
  ]) = _$UxJourneysCreateSupportHandoffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UxJourneysCreateSupportHandoffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UxJourneysCreateSupportHandoffDto> get serializer =>
      _$UxJourneysCreateSupportHandoffDtoSerializer();
}

class _$UxJourneysCreateSupportHandoffDtoSerializer
    implements PrimitiveSerializer<UxJourneysCreateSupportHandoffDto> {
  @override
  final Iterable<Type> types = const [
    UxJourneysCreateSupportHandoffDto,
    _$UxJourneysCreateSupportHandoffDto,
  ];

  @override
  final String wireName = r'UxJourneysCreateSupportHandoffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UxJourneysCreateSupportHandoffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
      specifiedType: const FullType(
        UxJourneysCreateSupportHandoffDtoSubjectKindEnum,
      ),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UxJourneysCreateSupportHandoffDto object, {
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
    required UxJourneysCreateSupportHandoffDtoBuilder result,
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
                      UxJourneysCreateSupportHandoffDtoSubjectKindEnum,
                    ),
                  )
                  as UxJourneysCreateSupportHandoffDtoSubjectKindEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UxJourneysCreateSupportHandoffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UxJourneysCreateSupportHandoffDtoBuilder();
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

class UxJourneysCreateSupportHandoffDtoSubjectKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'payment_query')
  static const UxJourneysCreateSupportHandoffDtoSubjectKindEnum paymentQuery =
      _$uxJourneysCreateSupportHandoffDtoSubjectKindEnum_paymentQuery;
  @BuiltValueEnumConst(wireName: r'attendance_query')
  static const UxJourneysCreateSupportHandoffDtoSubjectKindEnum
  attendanceQuery =
      _$uxJourneysCreateSupportHandoffDtoSubjectKindEnum_attendanceQuery;
  @BuiltValueEnumConst(wireName: r'grade_query')
  static const UxJourneysCreateSupportHandoffDtoSubjectKindEnum gradeQuery =
      _$uxJourneysCreateSupportHandoffDtoSubjectKindEnum_gradeQuery;
  @BuiltValueEnumConst(wireName: r'account_access')
  static const UxJourneysCreateSupportHandoffDtoSubjectKindEnum accountAccess =
      _$uxJourneysCreateSupportHandoffDtoSubjectKindEnum_accountAccess;
  @BuiltValueEnumConst(wireName: r'record_correction_request')
  static const UxJourneysCreateSupportHandoffDtoSubjectKindEnum
  recordCorrectionRequest =
      _$uxJourneysCreateSupportHandoffDtoSubjectKindEnum_recordCorrectionRequest;
  @BuiltValueEnumConst(wireName: r'other')
  static const UxJourneysCreateSupportHandoffDtoSubjectKindEnum other =
      _$uxJourneysCreateSupportHandoffDtoSubjectKindEnum_other;

  static Serializer<UxJourneysCreateSupportHandoffDtoSubjectKindEnum>
  get serializer =>
      _$uxJourneysCreateSupportHandoffDtoSubjectKindEnumSerializer;

  const UxJourneysCreateSupportHandoffDtoSubjectKindEnum._(String name)
    : super(name);

  static BuiltSet<UxJourneysCreateSupportHandoffDtoSubjectKindEnum>
  get values => _$uxJourneysCreateSupportHandoffDtoSubjectKindEnumValues;
  static UxJourneysCreateSupportHandoffDtoSubjectKindEnum valueOf(
    String name,
  ) => _$uxJourneysCreateSupportHandoffDtoSubjectKindEnumValueOf(name);
}
