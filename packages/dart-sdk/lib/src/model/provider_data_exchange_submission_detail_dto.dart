//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_data_exchange_submission_correction_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/provider_data_exchange_receipt_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_submission_detail_dto.g.dart';

/// ProviderDataExchangeSubmissionDetailDto
///
/// Properties:
/// * [id]
/// * [intentId]
/// * [connection]
/// * [schemaVersion]
/// * [purpose]
/// * [status]
/// * [refusalCode]
/// * [corrections]
/// * [recordCount]
/// * [acceptedCount]
/// * [isPartial]
/// * [correctsSubmissionId]
/// * [latestReceiptKind] - Kind of the latest receipt; null before any receipt
/// * [receipts] - Receipt chain, oldest first (at most 100)
/// * [createdAt]
@BuiltValue()
abstract class ProviderDataExchangeSubmissionDetailDto
    implements
        Built<
          ProviderDataExchangeSubmissionDetailDto,
          ProviderDataExchangeSubmissionDetailDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'connection')
  String get connection;

  @BuiltValueField(wireName: r'schema_version')
  String get schemaVersion;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'status')
  ProviderDataExchangeSubmissionDetailDtoStatusEnum get status;
  // enum statusEnum {  refused,  pending,  sent,  indeterminate,  };

  @BuiltValueField(wireName: r'refusal_code')
  String? get refusalCode;

  @BuiltValueField(wireName: r'corrections')
  BuiltList<ProviderDataExchangeSubmissionCorrectionViewDto> get corrections;

  @BuiltValueField(wireName: r'record_count')
  num get recordCount;

  @BuiltValueField(wireName: r'accepted_count')
  num get acceptedCount;

  @BuiltValueField(wireName: r'is_partial')
  bool get isPartial;

  @BuiltValueField(wireName: r'corrects_submission_id')
  String? get correctsSubmissionId;

  /// Kind of the latest receipt; null before any receipt
  @BuiltValueField(wireName: r'latest_receipt_kind')
  ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum?
  get latestReceiptKind;
  // enum latestReceiptKindEnum {  accepted,  rejected,  correction_required,  };

  /// Receipt chain, oldest first (at most 100)
  @BuiltValueField(wireName: r'receipts')
  BuiltList<ProviderDataExchangeReceiptViewDto> get receipts;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ProviderDataExchangeSubmissionDetailDto._();

  factory ProviderDataExchangeSubmissionDetailDto([
    void updates(ProviderDataExchangeSubmissionDetailDtoBuilder b),
  ]) = _$ProviderDataExchangeSubmissionDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeSubmissionDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeSubmissionDetailDto> get serializer =>
      _$ProviderDataExchangeSubmissionDetailDtoSerializer();
}

class _$ProviderDataExchangeSubmissionDetailDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeSubmissionDetailDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeSubmissionDetailDto,
    _$ProviderDataExchangeSubmissionDetailDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeSubmissionDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeSubmissionDetailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'connection';
    yield serializers.serialize(
      object.connection,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        ProviderDataExchangeSubmissionDetailDtoStatusEnum,
      ),
    );
    yield r'refusal_code';
    yield object.refusalCode == null
        ? null
        : serializers.serialize(
            object.refusalCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'corrections';
    yield serializers.serialize(
      object.corrections,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderDataExchangeSubmissionCorrectionViewDto),
      ]),
    );
    yield r'record_count';
    yield serializers.serialize(
      object.recordCount,
      specifiedType: const FullType(num),
    );
    yield r'accepted_count';
    yield serializers.serialize(
      object.acceptedCount,
      specifiedType: const FullType(num),
    );
    yield r'is_partial';
    yield serializers.serialize(
      object.isPartial,
      specifiedType: const FullType(bool),
    );
    yield r'corrects_submission_id';
    yield object.correctsSubmissionId == null
        ? null
        : serializers.serialize(
            object.correctsSubmissionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'latest_receipt_kind';
    yield object.latestReceiptKind == null
        ? null
        : serializers.serialize(
            object.latestReceiptKind,
            specifiedType: const FullType.nullable(
              ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum,
            ),
          );
    yield r'receipts';
    yield serializers.serialize(
      object.receipts,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderDataExchangeReceiptViewDto),
      ]),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeSubmissionDetailDto object, {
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
    required ProviderDataExchangeSubmissionDetailDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'connection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.connection = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVersion = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeSubmissionDetailDtoStatusEnum,
                    ),
                  )
                  as ProviderDataExchangeSubmissionDetailDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'refusal_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.refusalCode = valueDes;
          break;
        case r'corrections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderDataExchangeSubmissionCorrectionViewDto),
                    ]),
                  )
                  as BuiltList<ProviderDataExchangeSubmissionCorrectionViewDto>;
          result.corrections.replace(valueDes);
          break;
        case r'record_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.recordCount = valueDes;
          break;
        case r'accepted_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.acceptedCount = valueDes;
          break;
        case r'is_partial':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPartial = valueDes;
          break;
        case r'corrects_submission_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsSubmissionId = valueDes;
          break;
        case r'latest_receipt_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum,
                    ),
                  )
                  as ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum?;
          if (valueDes == null) continue;
          result.latestReceiptKind = valueDes;
          break;
        case r'receipts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderDataExchangeReceiptViewDto),
                    ]),
                  )
                  as BuiltList<ProviderDataExchangeReceiptViewDto>;
          result.receipts.replace(valueDes);
          break;
        case r'created_at':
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
  ProviderDataExchangeSubmissionDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeSubmissionDetailDtoBuilder();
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

class ProviderDataExchangeSubmissionDetailDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'refused')
  static const ProviderDataExchangeSubmissionDetailDtoStatusEnum refused =
      _$providerDataExchangeSubmissionDetailDtoStatusEnum_refused;
  @BuiltValueEnumConst(wireName: r'pending')
  static const ProviderDataExchangeSubmissionDetailDtoStatusEnum pending =
      _$providerDataExchangeSubmissionDetailDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'sent')
  static const ProviderDataExchangeSubmissionDetailDtoStatusEnum sent =
      _$providerDataExchangeSubmissionDetailDtoStatusEnum_sent;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const ProviderDataExchangeSubmissionDetailDtoStatusEnum indeterminate =
      _$providerDataExchangeSubmissionDetailDtoStatusEnum_indeterminate;

  static Serializer<ProviderDataExchangeSubmissionDetailDtoStatusEnum>
  get serializer =>
      _$providerDataExchangeSubmissionDetailDtoStatusEnumSerializer;

  const ProviderDataExchangeSubmissionDetailDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeSubmissionDetailDtoStatusEnum>
  get values => _$providerDataExchangeSubmissionDetailDtoStatusEnumValues;
  static ProviderDataExchangeSubmissionDetailDtoStatusEnum valueOf(
    String name,
  ) => _$providerDataExchangeSubmissionDetailDtoStatusEnumValueOf(name);
}

class ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum
    extends EnumClass {
  /// Kind of the latest receipt; null before any receipt
  @BuiltValueEnumConst(wireName: r'accepted')
  static const ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum
  accepted =
      _$providerDataExchangeSubmissionDetailDtoLatestReceiptKindEnum_accepted;

  /// Kind of the latest receipt; null before any receipt
  @BuiltValueEnumConst(wireName: r'rejected')
  static const ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum
  rejected =
      _$providerDataExchangeSubmissionDetailDtoLatestReceiptKindEnum_rejected;

  /// Kind of the latest receipt; null before any receipt
  @BuiltValueEnumConst(wireName: r'correction_required')
  static const ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum
  correctionRequired =
      _$providerDataExchangeSubmissionDetailDtoLatestReceiptKindEnum_correctionRequired;

  static Serializer<
    ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum
  >
  get serializer =>
      _$providerDataExchangeSubmissionDetailDtoLatestReceiptKindEnumSerializer;

  const ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum._(
    String name,
  ) : super(name);

  static BuiltSet<ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum>
  get values =>
      _$providerDataExchangeSubmissionDetailDtoLatestReceiptKindEnumValues;
  static ProviderDataExchangeSubmissionDetailDtoLatestReceiptKindEnum valueOf(
    String name,
  ) => _$providerDataExchangeSubmissionDetailDtoLatestReceiptKindEnumValueOf(
    name,
  );
}
