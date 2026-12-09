//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_operation_authority_tuple_dto.g.dart';

/// SyncOperationAuthorityTupleDto
///
/// Properties:
/// * [schoolId] - Leaf school (organization) the intent was captured in
/// * [roles] - Role names effective in that school at capture (comparison only)
/// * [profileVersion] - Offline release profile version the intent was authored under
/// * [rosterVersion] - Roster/assignment version at capture. Not verifiable yet: any value yields CHANGED_AUTHORITY (deny by default).
@BuiltValue()
abstract class SyncOperationAuthorityTupleDto
    implements
        Built<
          SyncOperationAuthorityTupleDto,
          SyncOperationAuthorityTupleDtoBuilder
        > {
  /// Leaf school (organization) the intent was captured in
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  /// Role names effective in that school at capture (comparison only)
  @BuiltValueField(wireName: r'roles')
  BuiltList<String> get roles;

  /// Offline release profile version the intent was authored under
  @BuiltValueField(wireName: r'profile_version')
  num get profileVersion;

  /// Roster/assignment version at capture. Not verifiable yet: any value yields CHANGED_AUTHORITY (deny by default).
  @BuiltValueField(wireName: r'roster_version')
  String? get rosterVersion;

  SyncOperationAuthorityTupleDto._();

  factory SyncOperationAuthorityTupleDto([
    void updates(SyncOperationAuthorityTupleDtoBuilder b),
  ]) = _$SyncOperationAuthorityTupleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncOperationAuthorityTupleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncOperationAuthorityTupleDto> get serializer =>
      _$SyncOperationAuthorityTupleDtoSerializer();
}

class _$SyncOperationAuthorityTupleDtoSerializer
    implements PrimitiveSerializer<SyncOperationAuthorityTupleDto> {
  @override
  final Iterable<Type> types = const [
    SyncOperationAuthorityTupleDto,
    _$SyncOperationAuthorityTupleDto,
  ];

  @override
  final String wireName = r'SyncOperationAuthorityTupleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncOperationAuthorityTupleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'roles';
    yield serializers.serialize(
      object.roles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'profile_version';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(num),
    );
    if (object.rosterVersion != null) {
      yield r'roster_version';
      yield serializers.serialize(
        object.rosterVersion,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncOperationAuthorityTupleDto object, {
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
    required SyncOperationAuthorityTupleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'roles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.roles.replace(valueDes);
          break;
        case r'profile_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.profileVersion = valueDes;
          break;
        case r'roster_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.rosterVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncOperationAuthorityTupleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncOperationAuthorityTupleDtoBuilder();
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
