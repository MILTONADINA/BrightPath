//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_verification_failure_view.g.dart';

/// ReleaseVerificationFailureView
///
/// Properties:
/// * [action]
/// * [outcomeCode]
/// * [createdAt]
@BuiltValue()
abstract class ReleaseVerificationFailureView
    implements
        Built<
          ReleaseVerificationFailureView,
          ReleaseVerificationFailureViewBuilder
        > {
  @BuiltValueField(wireName: r'action')
  String get action;

  @BuiltValueField(wireName: r'outcome_code')
  String get outcomeCode;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ReleaseVerificationFailureView._();

  factory ReleaseVerificationFailureView([
    void updates(ReleaseVerificationFailureViewBuilder b),
  ]) = _$ReleaseVerificationFailureView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseVerificationFailureViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseVerificationFailureView> get serializer =>
      _$ReleaseVerificationFailureViewSerializer();
}

class _$ReleaseVerificationFailureViewSerializer
    implements PrimitiveSerializer<ReleaseVerificationFailureView> {
  @override
  final Iterable<Type> types = const [
    ReleaseVerificationFailureView,
    _$ReleaseVerificationFailureView,
  ];

  @override
  final String wireName = r'ReleaseVerificationFailureView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseVerificationFailureView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'outcome_code';
    yield serializers.serialize(
      object.outcomeCode,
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
    ReleaseVerificationFailureView object, {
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
    required ReleaseVerificationFailureViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'outcome_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeCode = valueDes;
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
  ReleaseVerificationFailureView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseVerificationFailureViewBuilder();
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
