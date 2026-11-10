//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/create_membership_batch_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_membership_batch_dto.g.dart';

/// CreateMembershipBatchDto
///
/// Properties:
/// * [memberships] - Memberships to create (1 to 1500)
@BuiltValue()
abstract class CreateMembershipBatchDto
    implements
        Built<CreateMembershipBatchDto, CreateMembershipBatchDtoBuilder> {
  /// Memberships to create (1 to 1500)
  @BuiltValueField(wireName: r'memberships')
  BuiltList<CreateMembershipBatchRowDto> get memberships;

  CreateMembershipBatchDto._();

  factory CreateMembershipBatchDto([
    void updates(CreateMembershipBatchDtoBuilder b),
  ]) = _$CreateMembershipBatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMembershipBatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMembershipBatchDto> get serializer =>
      _$CreateMembershipBatchDtoSerializer();
}

class _$CreateMembershipBatchDtoSerializer
    implements PrimitiveSerializer<CreateMembershipBatchDto> {
  @override
  final Iterable<Type> types = const [
    CreateMembershipBatchDto,
    _$CreateMembershipBatchDto,
  ];

  @override
  final String wireName = r'CreateMembershipBatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMembershipBatchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'memberships';
    yield serializers.serialize(
      object.memberships,
      specifiedType: const FullType(BuiltList, [
        FullType(CreateMembershipBatchRowDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMembershipBatchDto object, {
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
    required CreateMembershipBatchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'memberships':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(CreateMembershipBatchRowDto),
            ]),
          ) as BuiltList<CreateMembershipBatchRowDto>;
          result.memberships.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateMembershipBatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMembershipBatchDtoBuilder();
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
