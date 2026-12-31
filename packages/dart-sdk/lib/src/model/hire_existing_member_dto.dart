//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hire_existing_member_dto.g.dart';

/// HireExistingMemberDto
///
/// Properties:
/// * [userId] - A member chosen from the staff-candidates list
@BuiltValue()
abstract class HireExistingMemberDto
    implements Built<HireExistingMemberDto, HireExistingMemberDtoBuilder> {
  /// A member chosen from the staff-candidates list
  @BuiltValueField(wireName: r'userId')
  String get userId;

  HireExistingMemberDto._();

  factory HireExistingMemberDto(
      [void updates(HireExistingMemberDtoBuilder b)]) = _$HireExistingMemberDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HireExistingMemberDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HireExistingMemberDto> get serializer =>
      _$HireExistingMemberDtoSerializer();
}

class _$HireExistingMemberDtoSerializer
    implements PrimitiveSerializer<HireExistingMemberDto> {
  @override
  final Iterable<Type> types = const [
    HireExistingMemberDto,
    _$HireExistingMemberDto
  ];

  @override
  final String wireName = r'HireExistingMemberDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HireExistingMemberDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    HireExistingMemberDto object, {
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
    required HireExistingMemberDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.userId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HireExistingMemberDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HireExistingMemberDtoBuilder();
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
