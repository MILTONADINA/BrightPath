//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/enrolment_policy_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'published_enrolment_policy_view.g.dart';

/// PublishedEnrolmentPolicyView
///
/// Properties:
/// * [policy]
@BuiltValue()
abstract class PublishedEnrolmentPolicyView
    implements
        Built<PublishedEnrolmentPolicyView,
            PublishedEnrolmentPolicyViewBuilder> {
  @BuiltValueField(wireName: r'policy')
  EnrolmentPolicyVersionView? get policy;

  PublishedEnrolmentPolicyView._();

  factory PublishedEnrolmentPolicyView(
          [void updates(PublishedEnrolmentPolicyViewBuilder b)]) =
      _$PublishedEnrolmentPolicyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishedEnrolmentPolicyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishedEnrolmentPolicyView> get serializer =>
      _$PublishedEnrolmentPolicyViewSerializer();
}

class _$PublishedEnrolmentPolicyViewSerializer
    implements PrimitiveSerializer<PublishedEnrolmentPolicyView> {
  @override
  final Iterable<Type> types = const [
    PublishedEnrolmentPolicyView,
    _$PublishedEnrolmentPolicyView
  ];

  @override
  final String wireName = r'PublishedEnrolmentPolicyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishedEnrolmentPolicyView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'policy';
    yield object.policy == null
        ? null
        : serializers.serialize(
            object.policy,
            specifiedType: const FullType.nullable(EnrolmentPolicyVersionView),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishedEnrolmentPolicyView object, {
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
    required PublishedEnrolmentPolicyViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'policy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(EnrolmentPolicyVersionView),
          ) as EnrolmentPolicyVersionView?;
          if (valueDes == null) continue;
          result.policy.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishedEnrolmentPolicyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishedEnrolmentPolicyViewBuilder();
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
