//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_family_activation_view.g.dart';

/// ResearchFamilyActivationView
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [createdAt]
/// * [family]
/// * [profileVersion]
/// * [activatedAt]
/// * [revokedAt]
@BuiltValue()
abstract class ResearchFamilyActivationView
    implements
        Built<ResearchFamilyActivationView,
            ResearchFamilyActivationViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'family')
  String get family;

  @BuiltValueField(wireName: r'profile_version')
  String get profileVersion;

  @BuiltValueField(wireName: r'activated_at')
  DateTime get activatedAt;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  ResearchFamilyActivationView._();

  factory ResearchFamilyActivationView(
          [void updates(ResearchFamilyActivationViewBuilder b)]) =
      _$ResearchFamilyActivationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchFamilyActivationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchFamilyActivationView> get serializer =>
      _$ResearchFamilyActivationViewSerializer();
}

class _$ResearchFamilyActivationViewSerializer
    implements PrimitiveSerializer<ResearchFamilyActivationView> {
  @override
  final Iterable<Type> types = const [
    ResearchFamilyActivationView,
    _$ResearchFamilyActivationView
  ];

  @override
  final String wireName = r'ResearchFamilyActivationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchFamilyActivationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(String),
    );
    yield r'profile_version';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(String),
    );
    yield r'activated_at';
    yield serializers.serialize(
      object.activatedAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.revokedAt != null) {
      yield r'revoked_at';
      yield serializers.serialize(
        object.revokedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchFamilyActivationView object, {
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
    required ResearchFamilyActivationViewBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.family = valueDes;
          break;
        case r'profile_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileVersion = valueDes;
          break;
        case r'activated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.activatedAt = valueDes;
          break;
        case r'revoked_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchFamilyActivationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchFamilyActivationViewBuilder();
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
