//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_operation_result_view.g.dart';

/// SyncOperationResultView
///
/// Properties:
/// * [success]
/// * [id] - Upsert only: the written record id
/// * [serverUpdatedAt] - Upsert only: the server version after the write
/// * [created] - Upsert only: true when the record was created
@BuiltValue()
abstract class SyncOperationResultView
    implements Built<SyncOperationResultView, SyncOperationResultViewBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// Upsert only: the written record id
  @BuiltValueField(wireName: r'id')
  String? get id;

  /// Upsert only: the server version after the write
  @BuiltValueField(wireName: r'server_updated_at')
  DateTime? get serverUpdatedAt;

  /// Upsert only: true when the record was created
  @BuiltValueField(wireName: r'created')
  bool? get created;

  SyncOperationResultView._();

  factory SyncOperationResultView([
    void updates(SyncOperationResultViewBuilder b),
  ]) = _$SyncOperationResultView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncOperationResultViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncOperationResultView> get serializer =>
      _$SyncOperationResultViewSerializer();
}

class _$SyncOperationResultViewSerializer
    implements PrimitiveSerializer<SyncOperationResultView> {
  @override
  final Iterable<Type> types = const [
    SyncOperationResultView,
    _$SyncOperationResultView,
  ];

  @override
  final String wireName = r'SyncOperationResultView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncOperationResultView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
        specifiedType: const FullType(String),
      );
    }
    if (object.serverUpdatedAt != null) {
      yield r'server_updated_at';
      yield serializers.serialize(
        object.serverUpdatedAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.created != null) {
      yield r'created';
      yield serializers.serialize(
        object.created,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncOperationResultView object, {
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
    required SyncOperationResultViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'server_updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.serverUpdatedAt = valueDes;
          break;
        case r'created':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.created = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncOperationResultView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncOperationResultViewBuilder();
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
