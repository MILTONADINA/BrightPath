//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_event_model_operations_item_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_operations_view_response_dto.g.dart';

/// AlumniEventModelOperationsViewResponseDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [capacity]
/// * [consumedUnits]
/// * [overCapacity]
@BuiltValue()
abstract class AlumniEventModelOperationsViewResponseDto
    implements
        Built<
          AlumniEventModelOperationsViewResponseDto,
          AlumniEventModelOperationsViewResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniEventModelOperationsItemResponseDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  @BuiltValueField(wireName: r'consumed_units')
  num get consumedUnits;

  @BuiltValueField(wireName: r'over_capacity')
  bool get overCapacity;

  AlumniEventModelOperationsViewResponseDto._();

  factory AlumniEventModelOperationsViewResponseDto([
    void updates(AlumniEventModelOperationsViewResponseDtoBuilder b),
  ]) = _$AlumniEventModelOperationsViewResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelOperationsViewResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelOperationsViewResponseDto> get serializer =>
      _$AlumniEventModelOperationsViewResponseDtoSerializer();
}

class _$AlumniEventModelOperationsViewResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelOperationsViewResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelOperationsViewResponseDto,
    _$AlumniEventModelOperationsViewResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelOperationsViewResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelOperationsViewResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniEventModelOperationsItemResponseDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'capacity';
    yield object.capacity == null
        ? null
        : serializers.serialize(
            object.capacity,
            specifiedType: const FullType.nullable(num),
          );
    yield r'consumed_units';
    yield serializers.serialize(
      object.consumedUnits,
      specifiedType: const FullType(num),
    );
    yield r'over_capacity';
    yield serializers.serialize(
      object.overCapacity,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelOperationsViewResponseDto object, {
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
    required AlumniEventModelOperationsViewResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniEventModelOperationsItemResponseDto),
                    ]),
                  )
                  as BuiltList<AlumniEventModelOperationsItemResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.capacity = valueDes;
          break;
        case r'consumed_units':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.consumedUnits = valueDes;
          break;
        case r'over_capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.overCapacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelOperationsViewResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelOperationsViewResponseDtoBuilder();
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
