//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assignment_receipt_dto.g.dart';

/// AssignmentReceiptDto
///
/// Properties:
/// * [id]
@BuiltValue()
abstract class AssignmentReceiptDto
    implements Built<AssignmentReceiptDto, AssignmentReceiptDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  AssignmentReceiptDto._();

  factory AssignmentReceiptDto([void updates(AssignmentReceiptDtoBuilder b)]) =
      _$AssignmentReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignmentReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignmentReceiptDto> get serializer =>
      _$AssignmentReceiptDtoSerializer();
}

class _$AssignmentReceiptDtoSerializer
    implements PrimitiveSerializer<AssignmentReceiptDto> {
  @override
  final Iterable<Type> types = const [
    AssignmentReceiptDto,
    _$AssignmentReceiptDto
  ];

  @override
  final String wireName = r'AssignmentReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignmentReceiptDto object, {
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
    AssignmentReceiptDto object, {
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
    required AssignmentReceiptDtoBuilder result,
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
  AssignmentReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignmentReceiptDtoBuilder();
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
