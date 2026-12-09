//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_create_export_snapshot_dto.g.dart';

/// ProviderDataExchangeCreateExportSnapshotDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the original snapshot, never a second disclosure
/// * [dataset]
/// * [purpose]
/// * [recipientId]
/// * [columns] - Subset of the purpose allowlist; empty means the whole allowlist
/// * [acknowledgeIrreversible] - Must be true: bytes already delivered cannot be recalled
@BuiltValue()
abstract class ProviderDataExchangeCreateExportSnapshotDto
    implements
        Built<
          ProviderDataExchangeCreateExportSnapshotDto,
          ProviderDataExchangeCreateExportSnapshotDtoBuilder
        > {
  /// Client intent; a replay returns the original snapshot, never a second disclosure
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'dataset')
  ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum get dataset;
  // enum datasetEnum {  students,  staff,  };

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  /// Subset of the purpose allowlist; empty means the whole allowlist
  @BuiltValueField(wireName: r'columns')
  BuiltList<String>? get columns;

  /// Must be true: bytes already delivered cannot be recalled
  @BuiltValueField(wireName: r'acknowledge_irreversible')
  bool get acknowledgeIrreversible;

  ProviderDataExchangeCreateExportSnapshotDto._();

  factory ProviderDataExchangeCreateExportSnapshotDto([
    void updates(ProviderDataExchangeCreateExportSnapshotDtoBuilder b),
  ]) = _$ProviderDataExchangeCreateExportSnapshotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeCreateExportSnapshotDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeCreateExportSnapshotDto>
  get serializer => _$ProviderDataExchangeCreateExportSnapshotDtoSerializer();
}

class _$ProviderDataExchangeCreateExportSnapshotDtoSerializer
    implements
        PrimitiveSerializer<ProviderDataExchangeCreateExportSnapshotDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeCreateExportSnapshotDto,
    _$ProviderDataExchangeCreateExportSnapshotDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeCreateExportSnapshotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeCreateExportSnapshotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'dataset';
    yield serializers.serialize(
      object.dataset,
      specifiedType: const FullType(
        ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum,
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
    if (object.columns != null) {
      yield r'columns';
      yield serializers.serialize(
        object.columns,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'acknowledge_irreversible';
    yield serializers.serialize(
      object.acknowledgeIrreversible,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeCreateExportSnapshotDto object, {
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
    required ProviderDataExchangeCreateExportSnapshotDtoBuilder result,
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
        case r'dataset':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum,
                    ),
                  )
                  as ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum;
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
        case r'acknowledge_irreversible':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.acknowledgeIrreversible = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeCreateExportSnapshotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeCreateExportSnapshotDtoBuilder();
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

class ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'students')
  static const ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum students =
      _$providerDataExchangeCreateExportSnapshotDtoDatasetEnum_students;
  @BuiltValueEnumConst(wireName: r'staff')
  static const ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum staff =
      _$providerDataExchangeCreateExportSnapshotDtoDatasetEnum_staff;

  static Serializer<ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum>
  get serializer =>
      _$providerDataExchangeCreateExportSnapshotDtoDatasetEnumSerializer;

  const ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum>
  get values => _$providerDataExchangeCreateExportSnapshotDtoDatasetEnumValues;
  static ProviderDataExchangeCreateExportSnapshotDtoDatasetEnum valueOf(
    String name,
  ) => _$providerDataExchangeCreateExportSnapshotDtoDatasetEnumValueOf(name);
}
