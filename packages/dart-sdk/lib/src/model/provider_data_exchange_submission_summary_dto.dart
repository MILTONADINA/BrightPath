//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_submission_summary_dto.g.dart';

/// ProviderDataExchangeSubmissionSummaryDto
///
/// Properties:
/// * [id]
/// * [connection]
/// * [schemaVersion]
/// * [purpose]
/// * [status]
/// * [refusalCode]
/// * [recordCount]
/// * [acceptedCount]
/// * [isPartial]
/// * [correctsSubmissionId]
/// * [createdAt]
@BuiltValue()
abstract class ProviderDataExchangeSubmissionSummaryDto
    implements
        Built<
          ProviderDataExchangeSubmissionSummaryDto,
          ProviderDataExchangeSubmissionSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'connection')
  String get connection;

  @BuiltValueField(wireName: r'schema_version')
  String get schemaVersion;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'status')
  ProviderDataExchangeSubmissionSummaryDtoStatusEnum get status;
  // enum statusEnum {  refused,  pending,  sent,  indeterminate,  };

  @BuiltValueField(wireName: r'refusal_code')
  String? get refusalCode;

  @BuiltValueField(wireName: r'record_count')
  num get recordCount;

  @BuiltValueField(wireName: r'accepted_count')
  num get acceptedCount;

  @BuiltValueField(wireName: r'is_partial')
  bool get isPartial;

  @BuiltValueField(wireName: r'corrects_submission_id')
  String? get correctsSubmissionId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ProviderDataExchangeSubmissionSummaryDto._();

  factory ProviderDataExchangeSubmissionSummaryDto([
    void updates(ProviderDataExchangeSubmissionSummaryDtoBuilder b),
  ]) = _$ProviderDataExchangeSubmissionSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeSubmissionSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeSubmissionSummaryDto> get serializer =>
      _$ProviderDataExchangeSubmissionSummaryDtoSerializer();
}

class _$ProviderDataExchangeSubmissionSummaryDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeSubmissionSummaryDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeSubmissionSummaryDto,
    _$ProviderDataExchangeSubmissionSummaryDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeSubmissionSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeSubmissionSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
        ProviderDataExchangeSubmissionSummaryDtoStatusEnum,
      ),
    );
    yield r'refusal_code';
    yield object.refusalCode == null
        ? null
        : serializers.serialize(
            object.refusalCode,
            specifiedType: const FullType.nullable(String),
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
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeSubmissionSummaryDto object, {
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
    required ProviderDataExchangeSubmissionSummaryDtoBuilder result,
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
                      ProviderDataExchangeSubmissionSummaryDtoStatusEnum,
                    ),
                  )
                  as ProviderDataExchangeSubmissionSummaryDtoStatusEnum;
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
  ProviderDataExchangeSubmissionSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeSubmissionSummaryDtoBuilder();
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

class ProviderDataExchangeSubmissionSummaryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'refused')
  static const ProviderDataExchangeSubmissionSummaryDtoStatusEnum refused =
      _$providerDataExchangeSubmissionSummaryDtoStatusEnum_refused;
  @BuiltValueEnumConst(wireName: r'pending')
  static const ProviderDataExchangeSubmissionSummaryDtoStatusEnum pending =
      _$providerDataExchangeSubmissionSummaryDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'sent')
  static const ProviderDataExchangeSubmissionSummaryDtoStatusEnum sent =
      _$providerDataExchangeSubmissionSummaryDtoStatusEnum_sent;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const ProviderDataExchangeSubmissionSummaryDtoStatusEnum
  indeterminate =
      _$providerDataExchangeSubmissionSummaryDtoStatusEnum_indeterminate;

  static Serializer<ProviderDataExchangeSubmissionSummaryDtoStatusEnum>
  get serializer =>
      _$providerDataExchangeSubmissionSummaryDtoStatusEnumSerializer;

  const ProviderDataExchangeSubmissionSummaryDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeSubmissionSummaryDtoStatusEnum>
  get values => _$providerDataExchangeSubmissionSummaryDtoStatusEnumValues;
  static ProviderDataExchangeSubmissionSummaryDtoStatusEnum valueOf(
    String name,
  ) => _$providerDataExchangeSubmissionSummaryDtoStatusEnumValueOf(name);
}
