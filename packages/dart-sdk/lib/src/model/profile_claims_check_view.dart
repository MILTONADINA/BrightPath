//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/profile_unsupported_claim_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'profile_claims_check_view.g.dart';

/// ProfileClaimsCheckView
///
/// Properties:
/// * [checkedBlocks]
/// * [unsupported]
@BuiltValue()
abstract class ProfileClaimsCheckView
    implements Built<ProfileClaimsCheckView, ProfileClaimsCheckViewBuilder> {
  @BuiltValueField(wireName: r'checked_blocks')
  int get checkedBlocks;

  @BuiltValueField(wireName: r'unsupported')
  BuiltList<ProfileUnsupportedClaimView> get unsupported;

  ProfileClaimsCheckView._();

  factory ProfileClaimsCheckView([
    void updates(ProfileClaimsCheckViewBuilder b),
  ]) = _$ProfileClaimsCheckView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProfileClaimsCheckViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProfileClaimsCheckView> get serializer =>
      _$ProfileClaimsCheckViewSerializer();
}

class _$ProfileClaimsCheckViewSerializer
    implements PrimitiveSerializer<ProfileClaimsCheckView> {
  @override
  final Iterable<Type> types = const [
    ProfileClaimsCheckView,
    _$ProfileClaimsCheckView,
  ];

  @override
  final String wireName = r'ProfileClaimsCheckView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProfileClaimsCheckView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'checked_blocks';
    yield serializers.serialize(
      object.checkedBlocks,
      specifiedType: const FullType(int),
    );
    yield r'unsupported';
    yield serializers.serialize(
      object.unsupported,
      specifiedType: const FullType(BuiltList, [
        FullType(ProfileUnsupportedClaimView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProfileClaimsCheckView object, {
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
    required ProfileClaimsCheckViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'checked_blocks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.checkedBlocks = valueDes;
          break;
        case r'unsupported':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProfileUnsupportedClaimView),
                    ]),
                  )
                  as BuiltList<ProfileUnsupportedClaimView>;
          result.unsupported.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProfileClaimsCheckView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProfileClaimsCheckViewBuilder();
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
