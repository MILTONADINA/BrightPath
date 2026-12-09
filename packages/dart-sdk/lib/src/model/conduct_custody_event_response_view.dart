//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_custody_event_response_view.g.dart';

/// ConductCustodyEventResponseView
///
/// Properties:
/// * [seq]
/// * [kind]
/// * [objectDigest]
/// * [custodianId]
/// * [createdAt]
@BuiltValue()
abstract class ConductCustodyEventResponseView
    implements
        Built<
          ConductCustodyEventResponseView,
          ConductCustodyEventResponseViewBuilder
        > {
  @BuiltValueField(wireName: r'seq')
  int get seq;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'object_digest')
  String get objectDigest;

  @BuiltValueField(wireName: r'custodian_id')
  String get custodianId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ConductCustodyEventResponseView._();

  factory ConductCustodyEventResponseView([
    void updates(ConductCustodyEventResponseViewBuilder b),
  ]) = _$ConductCustodyEventResponseView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductCustodyEventResponseViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductCustodyEventResponseView> get serializer =>
      _$ConductCustodyEventResponseViewSerializer();
}

class _$ConductCustodyEventResponseViewSerializer
    implements PrimitiveSerializer<ConductCustodyEventResponseView> {
  @override
  final Iterable<Type> types = const [
    ConductCustodyEventResponseView,
    _$ConductCustodyEventResponseView,
  ];

  @override
  final String wireName = r'ConductCustodyEventResponseView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductCustodyEventResponseView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'seq';
    yield serializers.serialize(object.seq, specifiedType: const FullType(int));
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'object_digest';
    yield serializers.serialize(
      object.objectDigest,
      specifiedType: const FullType(String),
    );
    yield r'custodian_id';
    yield serializers.serialize(
      object.custodianId,
      specifiedType: const FullType(String),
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
    ConductCustodyEventResponseView object, {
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
    required ConductCustodyEventResponseViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'seq':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.seq = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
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
        case r'custodian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodianId = valueDes;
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
  ConductCustodyEventResponseView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductCustodyEventResponseViewBuilder();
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
