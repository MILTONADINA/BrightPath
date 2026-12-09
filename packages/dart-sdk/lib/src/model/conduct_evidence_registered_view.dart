//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conduct_custody_event_response_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_evidence_registered_view.g.dart';

/// ConductEvidenceRegisteredView
///
/// Properties:
/// * [id]
/// * [referenceType]
/// * [objectDigest]
/// * [custody]
/// * [replayed]
@BuiltValue()
abstract class ConductEvidenceRegisteredView
    implements
        Built<
          ConductEvidenceRegisteredView,
          ConductEvidenceRegisteredViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'reference_type')
  String get referenceType;

  @BuiltValueField(wireName: r'object_digest')
  String get objectDigest;

  @BuiltValueField(wireName: r'custody')
  BuiltList<ConductCustodyEventResponseView> get custody;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ConductEvidenceRegisteredView._();

  factory ConductEvidenceRegisteredView([
    void updates(ConductEvidenceRegisteredViewBuilder b),
  ]) = _$ConductEvidenceRegisteredView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductEvidenceRegisteredViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductEvidenceRegisteredView> get serializer =>
      _$ConductEvidenceRegisteredViewSerializer();
}

class _$ConductEvidenceRegisteredViewSerializer
    implements PrimitiveSerializer<ConductEvidenceRegisteredView> {
  @override
  final Iterable<Type> types = const [
    ConductEvidenceRegisteredView,
    _$ConductEvidenceRegisteredView,
  ];

  @override
  final String wireName = r'ConductEvidenceRegisteredView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductEvidenceRegisteredView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'reference_type';
    yield serializers.serialize(
      object.referenceType,
      specifiedType: const FullType(String),
    );
    yield r'object_digest';
    yield serializers.serialize(
      object.objectDigest,
      specifiedType: const FullType(String),
    );
    yield r'custody';
    yield serializers.serialize(
      object.custody,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductCustodyEventResponseView),
      ]),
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
    ConductEvidenceRegisteredView object, {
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
    required ConductEvidenceRegisteredViewBuilder result,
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
        case r'reference_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.referenceType = valueDes;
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
        case r'custody':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductCustodyEventResponseView),
                    ]),
                  )
                  as BuiltList<ConductCustodyEventResponseView>;
          result.custody.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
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
  ConductEvidenceRegisteredView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductEvidenceRegisteredViewBuilder();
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
