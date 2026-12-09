//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_restriction_exception_view.g.dart';

/// PrivacyRestrictionExceptionView
///
/// Properties:
/// * [kind]
/// * [ref]
/// * [operation]
@BuiltValue()
abstract class PrivacyRestrictionExceptionView
    implements
        Built<
          PrivacyRestrictionExceptionView,
          PrivacyRestrictionExceptionViewBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'ref')
  String get ref;

  @BuiltValueField(wireName: r'operation')
  String get operation;

  PrivacyRestrictionExceptionView._();

  factory PrivacyRestrictionExceptionView([
    void updates(PrivacyRestrictionExceptionViewBuilder b),
  ]) = _$PrivacyRestrictionExceptionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRestrictionExceptionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRestrictionExceptionView> get serializer =>
      _$PrivacyRestrictionExceptionViewSerializer();
}

class _$PrivacyRestrictionExceptionViewSerializer
    implements PrimitiveSerializer<PrivacyRestrictionExceptionView> {
  @override
  final Iterable<Type> types = const [
    PrivacyRestrictionExceptionView,
    _$PrivacyRestrictionExceptionView,
  ];

  @override
  final String wireName = r'PrivacyRestrictionExceptionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRestrictionExceptionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'ref';
    yield serializers.serialize(
      object.ref,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRestrictionExceptionView object, {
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
    required PrivacyRestrictionExceptionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ref = valueDes;
          break;
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRestrictionExceptionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRestrictionExceptionViewBuilder();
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
