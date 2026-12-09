//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_currency_bucket_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_outstanding_response_dto.g.dart';

/// PlatformOutstandingResponseDto
///
/// Properties:
/// * [tenantId]
/// * [tenantName]
/// * [amount] - Exact fixed-decimal money string; never a JSON number
/// * [currency]
/// * [byCurrency]
/// * [mixedCurrency]
/// * [unconvertedCurrencies]
/// * [dueDate]
/// * [daysOverdue]
/// * [invoiceCount]
@BuiltValue()
abstract class PlatformOutstandingResponseDto
    implements
        Built<
          PlatformOutstandingResponseDto,
          PlatformOutstandingResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'tenant_name')
  String get tenantName;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'byCurrency')
  BuiltList<PlatformCurrencyBucketResponseDto> get byCurrency;

  @BuiltValueField(wireName: r'mixedCurrency')
  bool get mixedCurrency;

  @BuiltValueField(wireName: r'unconvertedCurrencies')
  BuiltList<String> get unconvertedCurrencies;

  @BuiltValueField(wireName: r'due_date')
  DateTime get dueDate;

  @BuiltValueField(wireName: r'days_overdue')
  num get daysOverdue;

  @BuiltValueField(wireName: r'invoice_count')
  num get invoiceCount;

  PlatformOutstandingResponseDto._();

  factory PlatformOutstandingResponseDto([
    void updates(PlatformOutstandingResponseDtoBuilder b),
  ]) = _$PlatformOutstandingResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformOutstandingResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformOutstandingResponseDto> get serializer =>
      _$PlatformOutstandingResponseDtoSerializer();
}

class _$PlatformOutstandingResponseDtoSerializer
    implements PrimitiveSerializer<PlatformOutstandingResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformOutstandingResponseDto,
    _$PlatformOutstandingResponseDto,
  ];

  @override
  final String wireName = r'PlatformOutstandingResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformOutstandingResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_name';
    yield serializers.serialize(
      object.tenantName,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'byCurrency';
    yield serializers.serialize(
      object.byCurrency,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformCurrencyBucketResponseDto),
      ]),
    );
    yield r'mixedCurrency';
    yield serializers.serialize(
      object.mixedCurrency,
      specifiedType: const FullType(bool),
    );
    yield r'unconvertedCurrencies';
    yield serializers.serialize(
      object.unconvertedCurrencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'days_overdue';
    yield serializers.serialize(
      object.daysOverdue,
      specifiedType: const FullType(num),
    );
    yield r'invoice_count';
    yield serializers.serialize(
      object.invoiceCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformOutstandingResponseDto object, {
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
    required PlatformOutstandingResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'tenant_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantName = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'byCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformCurrencyBucketResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformCurrencyBucketResponseDto>;
          result.byCurrency.replace(valueDes);
          break;
        case r'mixedCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.mixedCurrency = valueDes;
          break;
        case r'unconvertedCurrencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.unconvertedCurrencies.replace(valueDes);
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.dueDate = valueDes;
          break;
        case r'days_overdue':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.daysOverdue = valueDes;
          break;
        case r'invoice_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.invoiceCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformOutstandingResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformOutstandingResponseDtoBuilder();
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
