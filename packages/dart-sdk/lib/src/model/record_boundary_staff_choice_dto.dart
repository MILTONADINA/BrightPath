//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_staff_choice_dto.g.dart';

/// RecordBoundaryStaffChoiceDto
///
/// Properties:
/// * [id]
/// * [staffNumber]
/// * [name]
@BuiltValue()
abstract class RecordBoundaryStaffChoiceDto
    implements
        Built<RecordBoundaryStaffChoiceDto,
            RecordBoundaryStaffChoiceDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_number')
  String get staffNumber;

  @BuiltValueField(wireName: r'name')
  String get name;

  RecordBoundaryStaffChoiceDto._();

  factory RecordBoundaryStaffChoiceDto(
          [void updates(RecordBoundaryStaffChoiceDtoBuilder b)]) =
      _$RecordBoundaryStaffChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryStaffChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStaffChoiceDto> get serializer =>
      _$RecordBoundaryStaffChoiceDtoSerializer();
}

class _$RecordBoundaryStaffChoiceDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryStaffChoiceDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStaffChoiceDto,
    _$RecordBoundaryStaffChoiceDto
  ];

  @override
  final String wireName = r'RecordBoundaryStaffChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStaffChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_number';
    yield serializers.serialize(
      object.staffNumber,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryStaffChoiceDto object, {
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
    required RecordBoundaryStaffChoiceDtoBuilder result,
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
        case r'staff_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffNumber = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryStaffChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryStaffChoiceDtoBuilder();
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
