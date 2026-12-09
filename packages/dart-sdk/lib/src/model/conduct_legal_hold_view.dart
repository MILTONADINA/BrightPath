//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_legal_hold_view.g.dart';

/// ConductLegalHoldView
///
/// Properties:
/// * [id]
/// * [evidenceId]
/// * [replayed]
@BuiltValue()
abstract class ConductLegalHoldView
    implements Built<ConductLegalHoldView, ConductLegalHoldViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'evidence_id')
  String get evidenceId;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ConductLegalHoldView._();

  factory ConductLegalHoldView([void updates(ConductLegalHoldViewBuilder b)]) =
      _$ConductLegalHoldView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductLegalHoldViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductLegalHoldView> get serializer =>
      _$ConductLegalHoldViewSerializer();
}

class _$ConductLegalHoldViewSerializer
    implements PrimitiveSerializer<ConductLegalHoldView> {
  @override
  final Iterable<Type> types = const [
    ConductLegalHoldView,
    _$ConductLegalHoldView,
  ];

  @override
  final String wireName = r'ConductLegalHoldView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductLegalHoldView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'evidence_id';
    yield serializers.serialize(
      object.evidenceId,
      specifiedType: const FullType(String),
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
    ConductLegalHoldView object, {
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
    required ConductLegalHoldViewBuilder result,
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
        case r'evidence_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceId = valueDes;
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
  ConductLegalHoldView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductLegalHoldViewBuilder();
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
