//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_membership_signed_change_view.g.dart';

/// CohortMembershipSignedChangeView
///
/// Properties:
/// * [effectId]
/// * [committedAt]
/// * [signerRoles]
@BuiltValue()
abstract class CohortMembershipSignedChangeView
    implements
        Built<CohortMembershipSignedChangeView,
            CohortMembershipSignedChangeViewBuilder> {
  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'committed_at')
  DateTime get committedAt;

  @BuiltValueField(wireName: r'signer_roles')
  BuiltList<String> get signerRoles;

  CohortMembershipSignedChangeView._();

  factory CohortMembershipSignedChangeView(
          [void updates(CohortMembershipSignedChangeViewBuilder b)]) =
      _$CohortMembershipSignedChangeView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortMembershipSignedChangeViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortMembershipSignedChangeView> get serializer =>
      _$CohortMembershipSignedChangeViewSerializer();
}

class _$CohortMembershipSignedChangeViewSerializer
    implements PrimitiveSerializer<CohortMembershipSignedChangeView> {
  @override
  final Iterable<Type> types = const [
    CohortMembershipSignedChangeView,
    _$CohortMembershipSignedChangeView
  ];

  @override
  final String wireName = r'CohortMembershipSignedChangeView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortMembershipSignedChangeView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'committed_at';
    yield serializers.serialize(
      object.committedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'signer_roles';
    yield serializers.serialize(
      object.signerRoles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortMembershipSignedChangeView object, {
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
    required CohortMembershipSignedChangeViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'effect_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectId = valueDes;
          break;
        case r'committed_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.committedAt = valueDes;
          break;
        case r'signer_roles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.signerRoles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortMembershipSignedChangeView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortMembershipSignedChangeViewBuilder();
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
