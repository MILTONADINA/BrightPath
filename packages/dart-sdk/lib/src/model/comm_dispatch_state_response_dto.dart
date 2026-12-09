//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_dispatch_recipient_state_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_dispatch_state_response_dto.g.dart';

/// CommDispatchStateResponseDto
///
/// Properties:
/// * [dispatchRef]
/// * [items]
/// * [limit]
/// * [offset]
/// * [hasMore]
@BuiltValue()
abstract class CommDispatchStateResponseDto
    implements
        Built<
          CommDispatchStateResponseDto,
          CommDispatchStateResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'dispatch_ref')
  String get dispatchRef;

  @BuiltValueField(wireName: r'items')
  BuiltList<CommDispatchRecipientStateDto> get items;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'offset')
  num get offset;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  CommDispatchStateResponseDto._();

  factory CommDispatchStateResponseDto([
    void updates(CommDispatchStateResponseDtoBuilder b),
  ]) = _$CommDispatchStateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommDispatchStateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommDispatchStateResponseDto> get serializer =>
      _$CommDispatchStateResponseDtoSerializer();
}

class _$CommDispatchStateResponseDtoSerializer
    implements PrimitiveSerializer<CommDispatchStateResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommDispatchStateResponseDto,
    _$CommDispatchStateResponseDto,
  ];

  @override
  final String wireName = r'CommDispatchStateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommDispatchStateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dispatch_ref';
    yield serializers.serialize(
      object.dispatchRef,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(CommDispatchRecipientStateDto),
      ]),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'offset';
    yield serializers.serialize(
      object.offset,
      specifiedType: const FullType(num),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommDispatchStateResponseDto object, {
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
    required CommDispatchStateResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dispatch_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dispatchRef = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CommDispatchRecipientStateDto),
                    ]),
                  )
                  as BuiltList<CommDispatchRecipientStateDto>;
          result.items.replace(valueDes);
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'offset':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offset = valueDes;
          break;
        case r'has_more':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommDispatchStateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommDispatchStateResponseDtoBuilder();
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
