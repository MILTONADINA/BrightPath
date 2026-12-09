//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conduct_custody_event_response_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_custody_read_response_view.g.dart';

/// ConductCustodyReadResponseView
///
/// Properties:
/// * [evidenceId]
/// * [chainOk]
/// * [brokenAt]
/// * [events]
@BuiltValue()
abstract class ConductCustodyReadResponseView
    implements
        Built<
          ConductCustodyReadResponseView,
          ConductCustodyReadResponseViewBuilder
        > {
  @BuiltValueField(wireName: r'evidence_id')
  String get evidenceId;

  @BuiltValueField(wireName: r'chain_ok')
  bool get chainOk;

  @BuiltValueField(wireName: r'broken_at')
  int? get brokenAt;

  @BuiltValueField(wireName: r'events')
  BuiltList<ConductCustodyEventResponseView> get events;

  ConductCustodyReadResponseView._();

  factory ConductCustodyReadResponseView([
    void updates(ConductCustodyReadResponseViewBuilder b),
  ]) = _$ConductCustodyReadResponseView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductCustodyReadResponseViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductCustodyReadResponseView> get serializer =>
      _$ConductCustodyReadResponseViewSerializer();
}

class _$ConductCustodyReadResponseViewSerializer
    implements PrimitiveSerializer<ConductCustodyReadResponseView> {
  @override
  final Iterable<Type> types = const [
    ConductCustodyReadResponseView,
    _$ConductCustodyReadResponseView,
  ];

  @override
  final String wireName = r'ConductCustodyReadResponseView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductCustodyReadResponseView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'evidence_id';
    yield serializers.serialize(
      object.evidenceId,
      specifiedType: const FullType(String),
    );
    yield r'chain_ok';
    yield serializers.serialize(
      object.chainOk,
      specifiedType: const FullType(bool),
    );
    yield r'broken_at';
    yield object.brokenAt == null
        ? null
        : serializers.serialize(
            object.brokenAt,
            specifiedType: const FullType.nullable(int),
          );
    yield r'events';
    yield serializers.serialize(
      object.events,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductCustodyEventResponseView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductCustodyReadResponseView object, {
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
    required ConductCustodyReadResponseViewBuilder result,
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
        case r'chain_ok':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.chainOk = valueDes;
          break;
        case r'broken_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.brokenAt = valueDes;
          break;
        case r'events':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductCustodyEventResponseView),
                    ]),
                  )
                  as BuiltList<ConductCustodyEventResponseView>;
          result.events.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductCustodyReadResponseView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductCustodyReadResponseViewBuilder();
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
