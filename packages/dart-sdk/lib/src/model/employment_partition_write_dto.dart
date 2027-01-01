//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_partition_write_dto.g.dart';

/// EmploymentPartitionWriteDto
///
/// Properties:
/// * [intentId]
/// * [phone]
/// * [addressLine]
/// * [documentType]
/// * [documentNumber]
/// * [expiresOn]
/// * [checkOutcome]
/// * [checkedOn]
/// * [title]
/// * [awardedOn]
/// * [accommodation]
/// * [reviewOn]
/// * [recordKind]
/// * [occurredOn]
/// * [rating]
/// * [reviewedOn]
/// * [currency] - ISO 4217 code
/// * [payAmountMinor] - Whole minor currency units
/// * [payPeriod]
/// * [bankName]
/// * [accountNumber]
/// * [taxNumber]
@BuiltValue()
abstract class EmploymentPartitionWriteDto
    implements
        Built<EmploymentPartitionWriteDto, EmploymentPartitionWriteDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'phone')
  String? get phone;

  @BuiltValueField(wireName: r'address_line')
  String? get addressLine;

  @BuiltValueField(wireName: r'document_type')
  EmploymentPartitionWriteDtoDocumentTypeEnum? get documentType;
  // enum documentTypeEnum {  national_id,  passport,  work_permit,  };

  @BuiltValueField(wireName: r'document_number')
  String? get documentNumber;

  @BuiltValueField(wireName: r'expires_on')
  Date? get expiresOn;

  @BuiltValueField(wireName: r'check_outcome')
  EmploymentPartitionWriteDtoCheckOutcomeEnum? get checkOutcome;
  // enum checkOutcomeEnum {  clear,  not_clear,  pending,  };

  @BuiltValueField(wireName: r'checked_on')
  Date? get checkedOn;

  @BuiltValueField(wireName: r'title')
  String? get title;

  @BuiltValueField(wireName: r'awarded_on')
  Date? get awardedOn;

  @BuiltValueField(wireName: r'accommodation')
  String? get accommodation;

  @BuiltValueField(wireName: r'review_on')
  Date? get reviewOn;

  @BuiltValueField(wireName: r'record_kind')
  EmploymentPartitionWriteDtoRecordKindEnum? get recordKind;
  // enum recordKindEnum {  commendation,  warning,  grievance,  };

  @BuiltValueField(wireName: r'occurred_on')
  Date? get occurredOn;

  @BuiltValueField(wireName: r'rating')
  EmploymentPartitionWriteDtoRatingEnum? get rating;
  // enum ratingEnum {  below,  meets,  exceeds,  };

  @BuiltValueField(wireName: r'reviewed_on')
  Date? get reviewedOn;

  /// ISO 4217 code
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Whole minor currency units
  @BuiltValueField(wireName: r'pay_amount_minor')
  num? get payAmountMinor;

  @BuiltValueField(wireName: r'pay_period')
  EmploymentPartitionWriteDtoPayPeriodEnum? get payPeriod;
  // enum payPeriodEnum {  month,  week,  day,  hour,  };

  @BuiltValueField(wireName: r'bank_name')
  String? get bankName;

  @BuiltValueField(wireName: r'account_number')
  String? get accountNumber;

  @BuiltValueField(wireName: r'tax_number')
  String? get taxNumber;

  EmploymentPartitionWriteDto._();

  factory EmploymentPartitionWriteDto(
          [void updates(EmploymentPartitionWriteDtoBuilder b)]) =
      _$EmploymentPartitionWriteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentPartitionWriteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentPartitionWriteDto> get serializer =>
      _$EmploymentPartitionWriteDtoSerializer();
}

class _$EmploymentPartitionWriteDtoSerializer
    implements PrimitiveSerializer<EmploymentPartitionWriteDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentPartitionWriteDto,
    _$EmploymentPartitionWriteDto
  ];

  @override
  final String wireName = r'EmploymentPartitionWriteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentPartitionWriteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.addressLine != null) {
      yield r'address_line';
      yield serializers.serialize(
        object.addressLine,
        specifiedType: const FullType(String),
      );
    }
    if (object.documentType != null) {
      yield r'document_type';
      yield serializers.serialize(
        object.documentType,
        specifiedType:
            const FullType(EmploymentPartitionWriteDtoDocumentTypeEnum),
      );
    }
    if (object.documentNumber != null) {
      yield r'document_number';
      yield serializers.serialize(
        object.documentNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiresOn != null) {
      yield r'expires_on';
      yield serializers.serialize(
        object.expiresOn,
        specifiedType: const FullType(Date),
      );
    }
    if (object.checkOutcome != null) {
      yield r'check_outcome';
      yield serializers.serialize(
        object.checkOutcome,
        specifiedType:
            const FullType(EmploymentPartitionWriteDtoCheckOutcomeEnum),
      );
    }
    if (object.checkedOn != null) {
      yield r'checked_on';
      yield serializers.serialize(
        object.checkedOn,
        specifiedType: const FullType(Date),
      );
    }
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.awardedOn != null) {
      yield r'awarded_on';
      yield serializers.serialize(
        object.awardedOn,
        specifiedType: const FullType(Date),
      );
    }
    if (object.accommodation != null) {
      yield r'accommodation';
      yield serializers.serialize(
        object.accommodation,
        specifiedType: const FullType(String),
      );
    }
    if (object.reviewOn != null) {
      yield r'review_on';
      yield serializers.serialize(
        object.reviewOn,
        specifiedType: const FullType(Date),
      );
    }
    if (object.recordKind != null) {
      yield r'record_kind';
      yield serializers.serialize(
        object.recordKind,
        specifiedType:
            const FullType(EmploymentPartitionWriteDtoRecordKindEnum),
      );
    }
    if (object.occurredOn != null) {
      yield r'occurred_on';
      yield serializers.serialize(
        object.occurredOn,
        specifiedType: const FullType(Date),
      );
    }
    if (object.rating != null) {
      yield r'rating';
      yield serializers.serialize(
        object.rating,
        specifiedType: const FullType(EmploymentPartitionWriteDtoRatingEnum),
      );
    }
    if (object.reviewedOn != null) {
      yield r'reviewed_on';
      yield serializers.serialize(
        object.reviewedOn,
        specifiedType: const FullType(Date),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.payAmountMinor != null) {
      yield r'pay_amount_minor';
      yield serializers.serialize(
        object.payAmountMinor,
        specifiedType: const FullType(num),
      );
    }
    if (object.payPeriod != null) {
      yield r'pay_period';
      yield serializers.serialize(
        object.payPeriod,
        specifiedType: const FullType(EmploymentPartitionWriteDtoPayPeriodEnum),
      );
    }
    if (object.bankName != null) {
      yield r'bank_name';
      yield serializers.serialize(
        object.bankName,
        specifiedType: const FullType(String),
      );
    }
    if (object.accountNumber != null) {
      yield r'account_number';
      yield serializers.serialize(
        object.accountNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.taxNumber != null) {
      yield r'tax_number';
      yield serializers.serialize(
        object.taxNumber,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentPartitionWriteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentPartitionWriteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'phone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.phone = valueDes;
          break;
        case r'address_line':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.addressLine = valueDes;
          break;
        case r'document_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentPartitionWriteDtoDocumentTypeEnum),
          ) as EmploymentPartitionWriteDtoDocumentTypeEnum;
          result.documentType = valueDes;
          break;
        case r'document_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.documentNumber = valueDes;
          break;
        case r'expires_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.expiresOn = valueDes;
          break;
        case r'check_outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentPartitionWriteDtoCheckOutcomeEnum),
          ) as EmploymentPartitionWriteDtoCheckOutcomeEnum;
          result.checkOutcome = valueDes;
          break;
        case r'checked_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.checkedOn = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'awarded_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.awardedOn = valueDes;
          break;
        case r'accommodation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.accommodation = valueDes;
          break;
        case r'review_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.reviewOn = valueDes;
          break;
        case r'record_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentPartitionWriteDtoRecordKindEnum),
          ) as EmploymentPartitionWriteDtoRecordKindEnum;
          result.recordKind = valueDes;
          break;
        case r'occurred_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.occurredOn = valueDes;
          break;
        case r'rating':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentPartitionWriteDtoRatingEnum),
          ) as EmploymentPartitionWriteDtoRatingEnum;
          result.rating = valueDes;
          break;
        case r'reviewed_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.reviewedOn = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'pay_amount_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.payAmountMinor = valueDes;
          break;
        case r'pay_period':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentPartitionWriteDtoPayPeriodEnum),
          ) as EmploymentPartitionWriteDtoPayPeriodEnum;
          result.payPeriod = valueDes;
          break;
        case r'bank_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.bankName = valueDes;
          break;
        case r'account_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.accountNumber = valueDes;
          break;
        case r'tax_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.taxNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentPartitionWriteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentPartitionWriteDtoBuilder();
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

class EmploymentPartitionWriteDtoDocumentTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'national_id')
  static const EmploymentPartitionWriteDtoDocumentTypeEnum nationalId =
      _$employmentPartitionWriteDtoDocumentTypeEnum_nationalId;
  @BuiltValueEnumConst(wireName: r'passport')
  static const EmploymentPartitionWriteDtoDocumentTypeEnum passport =
      _$employmentPartitionWriteDtoDocumentTypeEnum_passport;
  @BuiltValueEnumConst(wireName: r'work_permit')
  static const EmploymentPartitionWriteDtoDocumentTypeEnum workPermit =
      _$employmentPartitionWriteDtoDocumentTypeEnum_workPermit;

  static Serializer<EmploymentPartitionWriteDtoDocumentTypeEnum>
      get serializer => _$employmentPartitionWriteDtoDocumentTypeEnumSerializer;

  const EmploymentPartitionWriteDtoDocumentTypeEnum._(String name)
      : super(name);

  static BuiltSet<EmploymentPartitionWriteDtoDocumentTypeEnum> get values =>
      _$employmentPartitionWriteDtoDocumentTypeEnumValues;
  static EmploymentPartitionWriteDtoDocumentTypeEnum valueOf(String name) =>
      _$employmentPartitionWriteDtoDocumentTypeEnumValueOf(name);
}

class EmploymentPartitionWriteDtoCheckOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clear')
  static const EmploymentPartitionWriteDtoCheckOutcomeEnum clear =
      _$employmentPartitionWriteDtoCheckOutcomeEnum_clear;
  @BuiltValueEnumConst(wireName: r'not_clear')
  static const EmploymentPartitionWriteDtoCheckOutcomeEnum notClear =
      _$employmentPartitionWriteDtoCheckOutcomeEnum_notClear;
  @BuiltValueEnumConst(wireName: r'pending')
  static const EmploymentPartitionWriteDtoCheckOutcomeEnum pending =
      _$employmentPartitionWriteDtoCheckOutcomeEnum_pending;

  static Serializer<EmploymentPartitionWriteDtoCheckOutcomeEnum>
      get serializer => _$employmentPartitionWriteDtoCheckOutcomeEnumSerializer;

  const EmploymentPartitionWriteDtoCheckOutcomeEnum._(String name)
      : super(name);

  static BuiltSet<EmploymentPartitionWriteDtoCheckOutcomeEnum> get values =>
      _$employmentPartitionWriteDtoCheckOutcomeEnumValues;
  static EmploymentPartitionWriteDtoCheckOutcomeEnum valueOf(String name) =>
      _$employmentPartitionWriteDtoCheckOutcomeEnumValueOf(name);
}

class EmploymentPartitionWriteDtoRecordKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'commendation')
  static const EmploymentPartitionWriteDtoRecordKindEnum commendation =
      _$employmentPartitionWriteDtoRecordKindEnum_commendation;
  @BuiltValueEnumConst(wireName: r'warning')
  static const EmploymentPartitionWriteDtoRecordKindEnum warning =
      _$employmentPartitionWriteDtoRecordKindEnum_warning;
  @BuiltValueEnumConst(wireName: r'grievance')
  static const EmploymentPartitionWriteDtoRecordKindEnum grievance =
      _$employmentPartitionWriteDtoRecordKindEnum_grievance;

  static Serializer<EmploymentPartitionWriteDtoRecordKindEnum> get serializer =>
      _$employmentPartitionWriteDtoRecordKindEnumSerializer;

  const EmploymentPartitionWriteDtoRecordKindEnum._(String name) : super(name);

  static BuiltSet<EmploymentPartitionWriteDtoRecordKindEnum> get values =>
      _$employmentPartitionWriteDtoRecordKindEnumValues;
  static EmploymentPartitionWriteDtoRecordKindEnum valueOf(String name) =>
      _$employmentPartitionWriteDtoRecordKindEnumValueOf(name);
}

class EmploymentPartitionWriteDtoRatingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'below')
  static const EmploymentPartitionWriteDtoRatingEnum below =
      _$employmentPartitionWriteDtoRatingEnum_below;
  @BuiltValueEnumConst(wireName: r'meets')
  static const EmploymentPartitionWriteDtoRatingEnum meets =
      _$employmentPartitionWriteDtoRatingEnum_meets;
  @BuiltValueEnumConst(wireName: r'exceeds')
  static const EmploymentPartitionWriteDtoRatingEnum exceeds =
      _$employmentPartitionWriteDtoRatingEnum_exceeds;

  static Serializer<EmploymentPartitionWriteDtoRatingEnum> get serializer =>
      _$employmentPartitionWriteDtoRatingEnumSerializer;

  const EmploymentPartitionWriteDtoRatingEnum._(String name) : super(name);

  static BuiltSet<EmploymentPartitionWriteDtoRatingEnum> get values =>
      _$employmentPartitionWriteDtoRatingEnumValues;
  static EmploymentPartitionWriteDtoRatingEnum valueOf(String name) =>
      _$employmentPartitionWriteDtoRatingEnumValueOf(name);
}

class EmploymentPartitionWriteDtoPayPeriodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'month')
  static const EmploymentPartitionWriteDtoPayPeriodEnum month =
      _$employmentPartitionWriteDtoPayPeriodEnum_month;
  @BuiltValueEnumConst(wireName: r'week')
  static const EmploymentPartitionWriteDtoPayPeriodEnum week =
      _$employmentPartitionWriteDtoPayPeriodEnum_week;
  @BuiltValueEnumConst(wireName: r'day')
  static const EmploymentPartitionWriteDtoPayPeriodEnum day =
      _$employmentPartitionWriteDtoPayPeriodEnum_day;
  @BuiltValueEnumConst(wireName: r'hour')
  static const EmploymentPartitionWriteDtoPayPeriodEnum hour =
      _$employmentPartitionWriteDtoPayPeriodEnum_hour;

  static Serializer<EmploymentPartitionWriteDtoPayPeriodEnum> get serializer =>
      _$employmentPartitionWriteDtoPayPeriodEnumSerializer;

  const EmploymentPartitionWriteDtoPayPeriodEnum._(String name) : super(name);

  static BuiltSet<EmploymentPartitionWriteDtoPayPeriodEnum> get values =>
      _$employmentPartitionWriteDtoPayPeriodEnumValues;
  static EmploymentPartitionWriteDtoPayPeriodEnum valueOf(String name) =>
      _$employmentPartitionWriteDtoPayPeriodEnumValueOf(name);
}
