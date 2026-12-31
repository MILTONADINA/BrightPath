//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'operation_evidence_publication_view.g.dart';

/// OperationEvidencePublicationView
///
/// Properties:
/// * [id]
/// * [result]
/// * [collectorId]
/// * [producerId]
/// * [supersedesId]
/// * [reasonReference]
/// * [provenanceReference]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class OperationEvidencePublicationView
    implements
        Built<OperationEvidencePublicationView,
            OperationEvidencePublicationViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'result')
  OperationEvidencePublicationViewResultEnum get result;
  // enum resultEnum {  passed,  failed,  invalid,  };

  @BuiltValueField(wireName: r'collector_id')
  String get collectorId;

  @BuiltValueField(wireName: r'producer_id')
  String get producerId;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'reason_reference')
  String get reasonReference;

  @BuiltValueField(wireName: r'provenance_reference')
  String get provenanceReference;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  OperationEvidencePublicationView._();

  factory OperationEvidencePublicationView(
          [void updates(OperationEvidencePublicationViewBuilder b)]) =
      _$OperationEvidencePublicationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OperationEvidencePublicationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OperationEvidencePublicationView> get serializer =>
      _$OperationEvidencePublicationViewSerializer();
}

class _$OperationEvidencePublicationViewSerializer
    implements PrimitiveSerializer<OperationEvidencePublicationView> {
  @override
  final Iterable<Type> types = const [
    OperationEvidencePublicationView,
    _$OperationEvidencePublicationView
  ];

  @override
  final String wireName = r'OperationEvidencePublicationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OperationEvidencePublicationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(OperationEvidencePublicationViewResultEnum),
    );
    yield r'collector_id';
    yield serializers.serialize(
      object.collectorId,
      specifiedType: const FullType(String),
    );
    yield r'producer_id';
    yield serializers.serialize(
      object.producerId,
      specifiedType: const FullType(String),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason_reference';
    yield serializers.serialize(
      object.reasonReference,
      specifiedType: const FullType(String),
    );
    yield r'provenance_reference';
    yield serializers.serialize(
      object.provenanceReference,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OperationEvidencePublicationView object, {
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
    required OperationEvidencePublicationViewBuilder result,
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
        case r'result':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(OperationEvidencePublicationViewResultEnum),
          ) as OperationEvidencePublicationViewResultEnum;
          result.result = valueDes;
          break;
        case r'collector_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.collectorId = valueDes;
          break;
        case r'producer_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.producerId = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'reason_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasonReference = valueDes;
          break;
        case r'provenance_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceReference = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OperationEvidencePublicationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OperationEvidencePublicationViewBuilder();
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

class OperationEvidencePublicationViewResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'passed')
  static const OperationEvidencePublicationViewResultEnum passed =
      _$operationEvidencePublicationViewResultEnum_passed;
  @BuiltValueEnumConst(wireName: r'failed')
  static const OperationEvidencePublicationViewResultEnum failed =
      _$operationEvidencePublicationViewResultEnum_failed;
  @BuiltValueEnumConst(wireName: r'invalid')
  static const OperationEvidencePublicationViewResultEnum invalid =
      _$operationEvidencePublicationViewResultEnum_invalid;

  static Serializer<OperationEvidencePublicationViewResultEnum>
      get serializer => _$operationEvidencePublicationViewResultEnumSerializer;

  const OperationEvidencePublicationViewResultEnum._(String name) : super(name);

  static BuiltSet<OperationEvidencePublicationViewResultEnum> get values =>
      _$operationEvidencePublicationViewResultEnumValues;
  static OperationEvidencePublicationViewResultEnum valueOf(String name) =>
      _$operationEvidencePublicationViewResultEnumValueOf(name);
}
