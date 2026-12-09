//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_export_snapshot_view_dto.g.dart';

/// ProviderDataExchangeExportSnapshotViewDto
///
/// Properties:
/// * [id]
/// * [intentId] - Client intent of the snapshot
/// * [dataset]
/// * [purpose]
/// * [recipientId]
/// * [columns]
/// * [rowCount]
/// * [isPartial]
/// * [partialReason]
/// * [completenessCode]
/// * [expiresAt]
/// * [acknowledgedAt]
/// * [createdAt] - Snapshot time
@BuiltValue()
abstract class ProviderDataExchangeExportSnapshotViewDto
    implements
        Built<
          ProviderDataExchangeExportSnapshotViewDto,
          ProviderDataExchangeExportSnapshotViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Client intent of the snapshot
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'dataset')
  ProviderDataExchangeExportSnapshotViewDtoDatasetEnum get dataset;
  // enum datasetEnum {  students,  staff,  };

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'columns')
  BuiltList<String> get columns;

  @BuiltValueField(wireName: r'row_count')
  num get rowCount;

  @BuiltValueField(wireName: r'is_partial')
  bool get isPartial;

  @BuiltValueField(wireName: r'partial_reason')
  String? get partialReason;

  @BuiltValueField(wireName: r'completeness_code')
  String? get completenessCode;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'acknowledged_at')
  DateTime get acknowledgedAt;

  /// Snapshot time
  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ProviderDataExchangeExportSnapshotViewDto._();

  factory ProviderDataExchangeExportSnapshotViewDto([
    void updates(ProviderDataExchangeExportSnapshotViewDtoBuilder b),
  ]) = _$ProviderDataExchangeExportSnapshotViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeExportSnapshotViewDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeExportSnapshotViewDto> get serializer =>
      _$ProviderDataExchangeExportSnapshotViewDtoSerializer();
}

class _$ProviderDataExchangeExportSnapshotViewDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeExportSnapshotViewDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeExportSnapshotViewDto,
    _$ProviderDataExchangeExportSnapshotViewDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeExportSnapshotViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeExportSnapshotViewDto object, {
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
    yield r'dataset';
    yield serializers.serialize(
      object.dataset,
      specifiedType: const FullType(
        ProviderDataExchangeExportSnapshotViewDtoDatasetEnum,
      ),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'columns';
    yield serializers.serialize(
      object.columns,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'row_count';
    yield serializers.serialize(
      object.rowCount,
      specifiedType: const FullType(num),
    );
    yield r'is_partial';
    yield serializers.serialize(
      object.isPartial,
      specifiedType: const FullType(bool),
    );
    yield r'partial_reason';
    yield object.partialReason == null
        ? null
        : serializers.serialize(
            object.partialReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'completeness_code';
    yield object.completenessCode == null
        ? null
        : serializers.serialize(
            object.completenessCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'acknowledged_at';
    yield serializers.serialize(
      object.acknowledgedAt,
      specifiedType: const FullType(DateTime),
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
    ProviderDataExchangeExportSnapshotViewDto object, {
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
    required ProviderDataExchangeExportSnapshotViewDtoBuilder result,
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
        case r'dataset':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeExportSnapshotViewDtoDatasetEnum,
                    ),
                  )
                  as ProviderDataExchangeExportSnapshotViewDtoDatasetEnum;
          result.dataset = valueDes;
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
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'columns':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.columns.replace(valueDes);
          break;
        case r'row_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rowCount = valueDes;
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
        case r'partial_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.partialReason = valueDes;
          break;
        case r'completeness_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.completenessCode = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'acknowledged_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.acknowledgedAt = valueDes;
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
  ProviderDataExchangeExportSnapshotViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeExportSnapshotViewDtoBuilder();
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

class ProviderDataExchangeExportSnapshotViewDtoDatasetEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'students')
  static const ProviderDataExchangeExportSnapshotViewDtoDatasetEnum students =
      _$providerDataExchangeExportSnapshotViewDtoDatasetEnum_students;
  @BuiltValueEnumConst(wireName: r'staff')
  static const ProviderDataExchangeExportSnapshotViewDtoDatasetEnum staff =
      _$providerDataExchangeExportSnapshotViewDtoDatasetEnum_staff;

  static Serializer<ProviderDataExchangeExportSnapshotViewDtoDatasetEnum>
  get serializer =>
      _$providerDataExchangeExportSnapshotViewDtoDatasetEnumSerializer;

  const ProviderDataExchangeExportSnapshotViewDtoDatasetEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeExportSnapshotViewDtoDatasetEnum>
  get values => _$providerDataExchangeExportSnapshotViewDtoDatasetEnumValues;
  static ProviderDataExchangeExportSnapshotViewDtoDatasetEnum valueOf(
    String name,
  ) => _$providerDataExchangeExportSnapshotViewDtoDatasetEnumValueOf(name);
}
