//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'profile_choice_view.g.dart';

/// ProfileChoiceView
///
/// Properties:
/// * [profileKey]
/// * [profileVersion]
@BuiltValue()
abstract class ProfileChoiceView
    implements Built<ProfileChoiceView, ProfileChoiceViewBuilder> {
  @BuiltValueField(wireName: r'profile_key')
  String get profileKey;

  @BuiltValueField(wireName: r'profile_version')
  num get profileVersion;

  ProfileChoiceView._();

  factory ProfileChoiceView([void updates(ProfileChoiceViewBuilder b)]) =
      _$ProfileChoiceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProfileChoiceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProfileChoiceView> get serializer =>
      _$ProfileChoiceViewSerializer();
}

class _$ProfileChoiceViewSerializer
    implements PrimitiveSerializer<ProfileChoiceView> {
  @override
  final Iterable<Type> types = const [ProfileChoiceView, _$ProfileChoiceView];

  @override
  final String wireName = r'ProfileChoiceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProfileChoiceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_key';
    yield serializers.serialize(
      object.profileKey,
      specifiedType: const FullType(String),
    );
    yield r'profile_version';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProfileChoiceView object, {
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
    required ProfileChoiceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileKey = valueDes;
          break;
        case r'profile_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.profileVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProfileChoiceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProfileChoiceViewBuilder();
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
