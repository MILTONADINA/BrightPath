//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'access_receipt_dto.g.dart';

/// AccessReceiptDto
///
/// Properties:
/// * [id]
@BuiltValue()
abstract class AccessReceiptDto
    implements Built<AccessReceiptDto, AccessReceiptDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  AccessReceiptDto._();

  factory AccessReceiptDto([void updates(AccessReceiptDtoBuilder b)]) =
      _$AccessReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AccessReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AccessReceiptDto> get serializer =>
      _$AccessReceiptDtoSerializer();
}

class _$AccessReceiptDtoSerializer
    implements PrimitiveSerializer<AccessReceiptDto> {
  @override
  final Iterable<Type> types = const [AccessReceiptDto, _$AccessReceiptDto];

  @override
  final String wireName = r'AccessReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AccessReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AccessReceiptDto object, {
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
    required AccessReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AccessReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AccessReceiptDtoBuilder();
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
