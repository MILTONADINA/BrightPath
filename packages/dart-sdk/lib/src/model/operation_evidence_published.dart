//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/operation_evidence_publication_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'operation_evidence_published.g.dart';

/// OperationEvidencePublished
///
/// Properties:
/// * [publication]
/// * [replayed]
@BuiltValue()
abstract class OperationEvidencePublished
    implements
        Built<OperationEvidencePublished, OperationEvidencePublishedBuilder> {
  @BuiltValueField(wireName: r'publication')
  OperationEvidencePublicationView get publication;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  OperationEvidencePublished._();

  factory OperationEvidencePublished(
          [void updates(OperationEvidencePublishedBuilder b)]) =
      _$OperationEvidencePublished;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OperationEvidencePublishedBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OperationEvidencePublished> get serializer =>
      _$OperationEvidencePublishedSerializer();
}

class _$OperationEvidencePublishedSerializer
    implements PrimitiveSerializer<OperationEvidencePublished> {
  @override
  final Iterable<Type> types = const [
    OperationEvidencePublished,
    _$OperationEvidencePublished
  ];

  @override
  final String wireName = r'OperationEvidencePublished';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OperationEvidencePublished object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'publication';
    yield serializers.serialize(
      object.publication,
      specifiedType: const FullType(OperationEvidencePublicationView),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OperationEvidencePublished object, {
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
    required OperationEvidencePublishedBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'publication':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(OperationEvidencePublicationView),
          ) as OperationEvidencePublicationView;
          result.publication.replace(valueDes);
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OperationEvidencePublished deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OperationEvidencePublishedBuilder();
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
