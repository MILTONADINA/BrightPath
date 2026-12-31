//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'entry_procedure_in_force_view.g.dart';

/// EntryProcedureInForceView
///
/// Properties:
/// * [available]
/// * [procedure]
@BuiltValue()
abstract class EntryProcedureInForceView
    implements
        Built<EntryProcedureInForceView, EntryProcedureInForceViewBuilder> {
  @BuiltValueField(wireName: r'available')
  bool get available;

  @BuiltValueField(wireName: r'procedure')
  JsonObject? get procedure;

  EntryProcedureInForceView._();

  factory EntryProcedureInForceView(
          [void updates(EntryProcedureInForceViewBuilder b)]) =
      _$EntryProcedureInForceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EntryProcedureInForceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EntryProcedureInForceView> get serializer =>
      _$EntryProcedureInForceViewSerializer();
}

class _$EntryProcedureInForceViewSerializer
    implements PrimitiveSerializer<EntryProcedureInForceView> {
  @override
  final Iterable<Type> types = const [
    EntryProcedureInForceView,
    _$EntryProcedureInForceView
  ];

  @override
  final String wireName = r'EntryProcedureInForceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EntryProcedureInForceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'available';
    yield serializers.serialize(
      object.available,
      specifiedType: const FullType(bool),
    );
    yield r'procedure';
    yield object.procedure == null
        ? null
        : serializers.serialize(
            object.procedure,
            specifiedType: const FullType.nullable(JsonObject),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EntryProcedureInForceView object, {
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
    required EntryProcedureInForceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'available':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.available = valueDes;
          break;
        case r'procedure':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.procedure = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EntryProcedureInForceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EntryProcedureInForceViewBuilder();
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
