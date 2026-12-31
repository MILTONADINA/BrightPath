//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_billing_proration_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_billing_period_dto.g.dart';

/// PlatformBillingPeriodDto
///
/// Properties:
/// * [id]
/// * [invoiceNumber]
/// * [practiceOnly]
/// * [termNo]
/// * [startsAt]
/// * [endsAt]
/// * [cadence]
/// * [currency]
/// * [amountMinor] - Integer minor units as a decimal string
/// * [rateMinor] - Per learner, integer minor units
/// * [minimumMinor] - Integer minor units
/// * [priceVersion]
/// * [region]
/// * [learnerCount]
/// * [learnerCutoff]
/// * [learnerCountedAt]
/// * [calendarVersion]
/// * [proration]
/// * [taxStatus]
/// * [paid]
/// * [paidRecordedAt]
@BuiltValue()
abstract class PlatformBillingPeriodDto
    implements
        Built<PlatformBillingPeriodDto, PlatformBillingPeriodDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'invoice_number')
  String get invoiceNumber;

  @BuiltValueField(wireName: r'practice_only')
  bool get practiceOnly;

  @BuiltValueField(wireName: r'term_no')
  num get termNo;

  @BuiltValueField(wireName: r'starts_at')
  DateTime get startsAt;

  @BuiltValueField(wireName: r'ends_at')
  DateTime get endsAt;

  @BuiltValueField(wireName: r'cadence')
  PlatformBillingPeriodDtoCadenceEnum get cadence;
  // enum cadenceEnum {  term,  month,  };

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Integer minor units as a decimal string
  @BuiltValueField(wireName: r'amount_minor')
  String get amountMinor;

  /// Per learner, integer minor units
  @BuiltValueField(wireName: r'rate_minor')
  String get rateMinor;

  /// Integer minor units
  @BuiltValueField(wireName: r'minimum_minor')
  String get minimumMinor;

  @BuiltValueField(wireName: r'price_version')
  String get priceVersion;

  @BuiltValueField(wireName: r'region')
  String get region;

  @BuiltValueField(wireName: r'learner_count')
  num get learnerCount;

  @BuiltValueField(wireName: r'learner_cutoff')
  DateTime get learnerCutoff;

  @BuiltValueField(wireName: r'learner_counted_at')
  DateTime? get learnerCountedAt;

  @BuiltValueField(wireName: r'calendar_version')
  String? get calendarVersion;

  @BuiltValueField(wireName: r'proration')
  PlatformBillingProrationDto? get proration;

  @BuiltValueField(wireName: r'tax_status')
  PlatformBillingPeriodDtoTaxStatusEnum get taxStatus;
  // enum taxStatusEnum {  undetermined,  };

  @BuiltValueField(wireName: r'paid')
  bool get paid;

  @BuiltValueField(wireName: r'paid_recorded_at')
  DateTime? get paidRecordedAt;

  PlatformBillingPeriodDto._();

  factory PlatformBillingPeriodDto(
          [void updates(PlatformBillingPeriodDtoBuilder b)]) =
      _$PlatformBillingPeriodDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformBillingPeriodDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformBillingPeriodDto> get serializer =>
      _$PlatformBillingPeriodDtoSerializer();
}

class _$PlatformBillingPeriodDtoSerializer
    implements PrimitiveSerializer<PlatformBillingPeriodDto> {
  @override
  final Iterable<Type> types = const [
    PlatformBillingPeriodDto,
    _$PlatformBillingPeriodDto
  ];

  @override
  final String wireName = r'PlatformBillingPeriodDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformBillingPeriodDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'invoice_number';
    yield serializers.serialize(
      object.invoiceNumber,
      specifiedType: const FullType(String),
    );
    yield r'practice_only';
    yield serializers.serialize(
      object.practiceOnly,
      specifiedType: const FullType(bool),
    );
    yield r'term_no';
    yield serializers.serialize(
      object.termNo,
      specifiedType: const FullType(num),
    );
    yield r'starts_at';
    yield serializers.serialize(
      object.startsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'ends_at';
    yield serializers.serialize(
      object.endsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'cadence';
    yield serializers.serialize(
      object.cadence,
      specifiedType: const FullType(PlatformBillingPeriodDtoCadenceEnum),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
    yield r'rate_minor';
    yield serializers.serialize(
      object.rateMinor,
      specifiedType: const FullType(String),
    );
    yield r'minimum_minor';
    yield serializers.serialize(
      object.minimumMinor,
      specifiedType: const FullType(String),
    );
    yield r'price_version';
    yield serializers.serialize(
      object.priceVersion,
      specifiedType: const FullType(String),
    );
    yield r'region';
    yield serializers.serialize(
      object.region,
      specifiedType: const FullType(String),
    );
    yield r'learner_count';
    yield serializers.serialize(
      object.learnerCount,
      specifiedType: const FullType(num),
    );
    yield r'learner_cutoff';
    yield serializers.serialize(
      object.learnerCutoff,
      specifiedType: const FullType(DateTime),
    );
    yield r'learner_counted_at';
    yield object.learnerCountedAt == null
        ? null
        : serializers.serialize(
            object.learnerCountedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'calendar_version';
    yield object.calendarVersion == null
        ? null
        : serializers.serialize(
            object.calendarVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'proration';
    yield object.proration == null
        ? null
        : serializers.serialize(
            object.proration,
            specifiedType: const FullType.nullable(PlatformBillingProrationDto),
          );
    yield r'tax_status';
    yield serializers.serialize(
      object.taxStatus,
      specifiedType: const FullType(PlatformBillingPeriodDtoTaxStatusEnum),
    );
    yield r'paid';
    yield serializers.serialize(
      object.paid,
      specifiedType: const FullType(bool),
    );
    yield r'paid_recorded_at';
    yield object.paidRecordedAt == null
        ? null
        : serializers.serialize(
            object.paidRecordedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformBillingPeriodDto object, {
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
    required PlatformBillingPeriodDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'invoice_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.invoiceNumber = valueDes;
          break;
        case r'practice_only':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.practiceOnly = valueDes;
          break;
        case r'term_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.termNo = valueDes;
          break;
        case r'starts_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.startsAt = valueDes;
          break;
        case r'ends_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.endsAt = valueDes;
          break;
        case r'cadence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PlatformBillingPeriodDtoCadenceEnum),
          ) as PlatformBillingPeriodDtoCadenceEnum;
          result.cadence = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'amount_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.amountMinor = valueDes;
          break;
        case r'rate_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.rateMinor = valueDes;
          break;
        case r'minimum_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.minimumMinor = valueDes;
          break;
        case r'price_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.priceVersion = valueDes;
          break;
        case r'region':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.region = valueDes;
          break;
        case r'learner_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.learnerCount = valueDes;
          break;
        case r'learner_cutoff':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.learnerCutoff = valueDes;
          break;
        case r'learner_counted_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.learnerCountedAt = valueDes;
          break;
        case r'calendar_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.calendarVersion = valueDes;
          break;
        case r'proration':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(PlatformBillingProrationDto),
          ) as PlatformBillingProrationDto?;
          if (valueDes == null) continue;
          result.proration.replace(valueDes);
          break;
        case r'tax_status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(PlatformBillingPeriodDtoTaxStatusEnum),
          ) as PlatformBillingPeriodDtoTaxStatusEnum;
          result.taxStatus = valueDes;
          break;
        case r'paid':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.paid = valueDes;
          break;
        case r'paid_recorded_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.paidRecordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformBillingPeriodDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformBillingPeriodDtoBuilder();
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

class PlatformBillingPeriodDtoCadenceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'term')
  static const PlatformBillingPeriodDtoCadenceEnum term =
      _$platformBillingPeriodDtoCadenceEnum_term;
  @BuiltValueEnumConst(wireName: r'month')
  static const PlatformBillingPeriodDtoCadenceEnum month =
      _$platformBillingPeriodDtoCadenceEnum_month;

  static Serializer<PlatformBillingPeriodDtoCadenceEnum> get serializer =>
      _$platformBillingPeriodDtoCadenceEnumSerializer;

  const PlatformBillingPeriodDtoCadenceEnum._(String name) : super(name);

  static BuiltSet<PlatformBillingPeriodDtoCadenceEnum> get values =>
      _$platformBillingPeriodDtoCadenceEnumValues;
  static PlatformBillingPeriodDtoCadenceEnum valueOf(String name) =>
      _$platformBillingPeriodDtoCadenceEnumValueOf(name);
}

class PlatformBillingPeriodDtoTaxStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'undetermined')
  static const PlatformBillingPeriodDtoTaxStatusEnum undetermined =
      _$platformBillingPeriodDtoTaxStatusEnum_undetermined;

  static Serializer<PlatformBillingPeriodDtoTaxStatusEnum> get serializer =>
      _$platformBillingPeriodDtoTaxStatusEnumSerializer;

  const PlatformBillingPeriodDtoTaxStatusEnum._(String name) : super(name);

  static BuiltSet<PlatformBillingPeriodDtoTaxStatusEnum> get values =>
      _$platformBillingPeriodDtoTaxStatusEnumValues;
  static PlatformBillingPeriodDtoTaxStatusEnum valueOf(String name) =>
      _$platformBillingPeriodDtoTaxStatusEnumValueOf(name);
}
