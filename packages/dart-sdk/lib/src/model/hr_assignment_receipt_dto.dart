//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hr_assignment_receipt_dto.g.dart';

/// HrAssignmentReceiptDto
///
/// Properties:
/// * [id]
/// * [effectiveAt] - Calendar date a revocation ends the assignment, serialized as midnight UTC.
@BuiltValue()
abstract class HrAssignmentReceiptDto
    implements Built<HrAssignmentReceiptDto, HrAssignmentReceiptDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Calendar date a revocation ends the assignment, serialized as midnight UTC.
  @BuiltValueField(wireName: r'effective_at')
  DateTime? get effectiveAt;

  HrAssignmentReceiptDto._();

  factory HrAssignmentReceiptDto(
          [void updates(HrAssignmentReceiptDtoBuilder b)]) =
      _$HrAssignmentReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HrAssignmentReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HrAssignmentReceiptDto> get serializer =>
      _$HrAssignmentReceiptDtoSerializer();
}

class _$HrAssignmentReceiptDtoSerializer
    implements PrimitiveSerializer<HrAssignmentReceiptDto> {
  @override
  final Iterable<Type> types = const [
    HrAssignmentReceiptDto,
    _$HrAssignmentReceiptDto
  ];

  @override
  final String wireName = r'HrAssignmentReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HrAssignmentReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    if (object.effectiveAt != null) {
      yield r'effective_at';
      yield serializers.serialize(
        object.effectiveAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    HrAssignmentReceiptDto object, {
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
    required HrAssignmentReceiptDtoBuilder result,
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
        case r'effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HrAssignmentReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HrAssignmentReceiptDtoBuilder();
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
