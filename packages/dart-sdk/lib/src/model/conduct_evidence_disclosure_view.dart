//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_evidence_disclosure_view.g.dart';

/// ConductEvidenceDisclosureView
///
/// Properties:
/// * [evidenceId]
/// * [objectDigest]
@BuiltValue()
abstract class ConductEvidenceDisclosureView
    implements
        Built<
          ConductEvidenceDisclosureView,
          ConductEvidenceDisclosureViewBuilder
        > {
  @BuiltValueField(wireName: r'evidence_id')
  String get evidenceId;

  @BuiltValueField(wireName: r'object_digest')
  String get objectDigest;

  ConductEvidenceDisclosureView._();

  factory ConductEvidenceDisclosureView([
    void updates(ConductEvidenceDisclosureViewBuilder b),
  ]) = _$ConductEvidenceDisclosureView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductEvidenceDisclosureViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductEvidenceDisclosureView> get serializer =>
      _$ConductEvidenceDisclosureViewSerializer();
}

class _$ConductEvidenceDisclosureViewSerializer
    implements PrimitiveSerializer<ConductEvidenceDisclosureView> {
  @override
  final Iterable<Type> types = const [
    ConductEvidenceDisclosureView,
    _$ConductEvidenceDisclosureView,
  ];

  @override
  final String wireName = r'ConductEvidenceDisclosureView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductEvidenceDisclosureView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'evidence_id';
    yield serializers.serialize(
      object.evidenceId,
      specifiedType: const FullType(String),
    );
    yield r'object_digest';
    yield serializers.serialize(
      object.objectDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductEvidenceDisclosureView object, {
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
    required ConductEvidenceDisclosureViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'evidence_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceId = valueDes;
          break;
        case r'object_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductEvidenceDisclosureView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductEvidenceDisclosureViewBuilder();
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
