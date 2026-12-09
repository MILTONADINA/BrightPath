//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_replay_indeterminate_item_dto.g.dart';

/// ApiReplayIndeterminateItemDto
///
/// Properties:
/// * [effectId]
/// * [intentId]
/// * [catalogueOperationId]
/// * [createdAt]
@BuiltValue()
abstract class ApiReplayIndeterminateItemDto
    implements
        Built<
          ApiReplayIndeterminateItemDto,
          ApiReplayIndeterminateItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ApiReplayIndeterminateItemDto._();

  factory ApiReplayIndeterminateItemDto([
    void updates(ApiReplayIndeterminateItemDtoBuilder b),
  ]) = _$ApiReplayIndeterminateItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiReplayIndeterminateItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiReplayIndeterminateItemDto> get serializer =>
      _$ApiReplayIndeterminateItemDtoSerializer();
}

class _$ApiReplayIndeterminateItemDtoSerializer
    implements PrimitiveSerializer<ApiReplayIndeterminateItemDto> {
  @override
  final Iterable<Type> types = const [
    ApiReplayIndeterminateItemDto,
    _$ApiReplayIndeterminateItemDto,
  ];

  @override
  final String wireName = r'ApiReplayIndeterminateItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiReplayIndeterminateItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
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
    ApiReplayIndeterminateItemDto object, {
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
    required ApiReplayIndeterminateItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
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
  ApiReplayIndeterminateItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiReplayIndeterminateItemDtoBuilder();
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
