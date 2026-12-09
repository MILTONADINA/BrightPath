//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grant_principal_dto.dart';
import 'package:brightpath_api/src/model/role_grant_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'role_grant_candidates_response_dto.g.dart';

/// RoleGrantCandidatesResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class RoleGrantCandidatesResponseDto
    implements
        Built<
          RoleGrantCandidatesResponseDto,
          RoleGrantCandidatesResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<GrantPrincipalDto> get data;

  @BuiltValueField(wireName: r'meta')
  RoleGrantListMetaDto get meta;

  RoleGrantCandidatesResponseDto._();

  factory RoleGrantCandidatesResponseDto([
    void updates(RoleGrantCandidatesResponseDtoBuilder b),
  ]) = _$RoleGrantCandidatesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoleGrantCandidatesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoleGrantCandidatesResponseDto> get serializer =>
      _$RoleGrantCandidatesResponseDtoSerializer();
}

class _$RoleGrantCandidatesResponseDtoSerializer
    implements PrimitiveSerializer<RoleGrantCandidatesResponseDto> {
  @override
  final Iterable<Type> types = const [
    RoleGrantCandidatesResponseDto,
    _$RoleGrantCandidatesResponseDto,
  ];

  @override
  final String wireName = r'RoleGrantCandidatesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoleGrantCandidatesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(GrantPrincipalDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(RoleGrantListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoleGrantCandidatesResponseDto object, {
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
    required RoleGrantCandidatesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(GrantPrincipalDto),
                    ]),
                  )
                  as BuiltList<GrantPrincipalDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RoleGrantListMetaDto),
                  )
                  as RoleGrantListMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoleGrantCandidatesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoleGrantCandidatesResponseDtoBuilder();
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
