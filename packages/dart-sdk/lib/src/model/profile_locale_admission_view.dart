//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'profile_locale_admission_view.g.dart';

/// ProfileLocaleAdmissionView
///
/// Properties:
/// * [id]
/// * [locale]
/// * [surface]
/// * [outcome]
/// * [translationKeyVersion]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class ProfileLocaleAdmissionView
    implements
        Built<ProfileLocaleAdmissionView, ProfileLocaleAdmissionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'locale')
  String get locale;

  @BuiltValueField(wireName: r'surface')
  String get surface;

  @BuiltValueField(wireName: r'outcome')
  String get outcome;

  @BuiltValueField(wireName: r'translation_key_version')
  String get translationKeyVersion;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ProfileLocaleAdmissionView._();

  factory ProfileLocaleAdmissionView([
    void updates(ProfileLocaleAdmissionViewBuilder b),
  ]) = _$ProfileLocaleAdmissionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProfileLocaleAdmissionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProfileLocaleAdmissionView> get serializer =>
      _$ProfileLocaleAdmissionViewSerializer();
}

class _$ProfileLocaleAdmissionViewSerializer
    implements PrimitiveSerializer<ProfileLocaleAdmissionView> {
  @override
  final Iterable<Type> types = const [
    ProfileLocaleAdmissionView,
    _$ProfileLocaleAdmissionView,
  ];

  @override
  final String wireName = r'ProfileLocaleAdmissionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProfileLocaleAdmissionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(String),
    );
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(String),
    );
    yield r'translation_key_version';
    yield serializers.serialize(
      object.translationKeyVersion,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProfileLocaleAdmissionView object, {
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
    required ProfileLocaleAdmissionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locale = valueDes;
          break;
        case r'surface':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.surface = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcome = valueDes;
          break;
        case r'translation_key_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.translationKeyVersion = valueDes;
          break;
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProfileLocaleAdmissionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProfileLocaleAdmissionViewBuilder();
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
