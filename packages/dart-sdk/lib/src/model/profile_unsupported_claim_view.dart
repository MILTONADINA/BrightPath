//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'profile_unsupported_claim_view.g.dart';

/// ProfileUnsupportedClaimView
///
/// Properties:
/// * [blockIndex]
/// * [term]
/// * [dimension]
/// * [subject]
@BuiltValue()
abstract class ProfileUnsupportedClaimView
    implements
        Built<ProfileUnsupportedClaimView, ProfileUnsupportedClaimViewBuilder> {
  @BuiltValueField(wireName: r'block_index')
  int get blockIndex;

  @BuiltValueField(wireName: r'term')
  String get term;

  @BuiltValueField(wireName: r'dimension')
  String get dimension;

  @BuiltValueField(wireName: r'subject')
  String get subject;

  ProfileUnsupportedClaimView._();

  factory ProfileUnsupportedClaimView([
    void updates(ProfileUnsupportedClaimViewBuilder b),
  ]) = _$ProfileUnsupportedClaimView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProfileUnsupportedClaimViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProfileUnsupportedClaimView> get serializer =>
      _$ProfileUnsupportedClaimViewSerializer();
}

class _$ProfileUnsupportedClaimViewSerializer
    implements PrimitiveSerializer<ProfileUnsupportedClaimView> {
  @override
  final Iterable<Type> types = const [
    ProfileUnsupportedClaimView,
    _$ProfileUnsupportedClaimView,
  ];

  @override
  final String wireName = r'ProfileUnsupportedClaimView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProfileUnsupportedClaimView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'block_index';
    yield serializers.serialize(
      object.blockIndex,
      specifiedType: const FullType(int),
    );
    yield r'term';
    yield serializers.serialize(
      object.term,
      specifiedType: const FullType(String),
    );
    yield r'dimension';
    yield serializers.serialize(
      object.dimension,
      specifiedType: const FullType(String),
    );
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProfileUnsupportedClaimView object, {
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
    required ProfileUnsupportedClaimViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'block_index':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.blockIndex = valueDes;
          break;
        case r'term':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.term = valueDes;
          break;
        case r'dimension':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dimension = valueDes;
          break;
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProfileUnsupportedClaimView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProfileUnsupportedClaimViewBuilder();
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
