//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_referral_view.g.dart';

/// ClinicalReferralView
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [dispatchState]
/// * [followUpState]
/// * [replayed]
@BuiltValue()
abstract class ClinicalReferralView
    implements Built<ClinicalReferralView, ClinicalReferralViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'dispatch_state')
  String get dispatchState;

  @BuiltValueField(wireName: r'follow_up_state')
  String get followUpState;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ClinicalReferralView._();

  factory ClinicalReferralView([void updates(ClinicalReferralViewBuilder b)]) =
      _$ClinicalReferralView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalReferralViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalReferralView> get serializer =>
      _$ClinicalReferralViewSerializer();
}

class _$ClinicalReferralViewSerializer
    implements PrimitiveSerializer<ClinicalReferralView> {
  @override
  final Iterable<Type> types = const [
    ClinicalReferralView,
    _$ClinicalReferralView,
  ];

  @override
  final String wireName = r'ClinicalReferralView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalReferralView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'dispatch_state';
    yield serializers.serialize(
      object.dispatchState,
      specifiedType: const FullType(String),
    );
    yield r'follow_up_state';
    yield serializers.serialize(
      object.followUpState,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalReferralView object, {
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
    required ClinicalReferralViewBuilder result,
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'dispatch_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dispatchState = valueDes;
          break;
        case r'follow_up_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.followUpState = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalReferralView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalReferralViewBuilder();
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
