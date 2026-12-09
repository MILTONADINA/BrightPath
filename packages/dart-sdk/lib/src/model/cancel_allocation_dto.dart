//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cancel_allocation_dto.g.dart';

/// CancelAllocationDto
///
/// Properties:
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
@BuiltValue()
abstract class CancelAllocationDto
    implements Built<CancelAllocationDto, CancelAllocationDtoBuilder> {
  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CancelAllocationDto._();

  factory CancelAllocationDto([void updates(CancelAllocationDtoBuilder b)]) =
      _$CancelAllocationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CancelAllocationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CancelAllocationDto> get serializer =>
      _$CancelAllocationDtoSerializer();
}

class _$CancelAllocationDtoSerializer
    implements PrimitiveSerializer<CancelAllocationDto> {
  @override
  final Iterable<Type> types = const [
    CancelAllocationDto,
    _$CancelAllocationDto,
  ];

  @override
  final String wireName = r'CancelAllocationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CancelAllocationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CancelAllocationDto object, {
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
    required CancelAllocationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CancelAllocationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CancelAllocationDtoBuilder();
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
