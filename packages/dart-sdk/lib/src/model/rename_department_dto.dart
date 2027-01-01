//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rename_department_dto.g.dart';

/// RenameDepartmentDto
///
/// Properties:
/// * [name] - Department name
@BuiltValue()
abstract class RenameDepartmentDto
    implements Built<RenameDepartmentDto, RenameDepartmentDtoBuilder> {
  /// Department name
  @BuiltValueField(wireName: r'name')
  String get name;

  RenameDepartmentDto._();

  factory RenameDepartmentDto([void updates(RenameDepartmentDtoBuilder b)]) =
      _$RenameDepartmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RenameDepartmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RenameDepartmentDto> get serializer =>
      _$RenameDepartmentDtoSerializer();
}

class _$RenameDepartmentDtoSerializer
    implements PrimitiveSerializer<RenameDepartmentDto> {
  @override
  final Iterable<Type> types = const [
    RenameDepartmentDto,
    _$RenameDepartmentDto
  ];

  @override
  final String wireName = r'RenameDepartmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RenameDepartmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RenameDepartmentDto object, {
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
    required RenameDepartmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  RenameDepartmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RenameDepartmentDtoBuilder();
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
