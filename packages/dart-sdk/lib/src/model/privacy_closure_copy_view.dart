//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_closure_copy_view.g.dart';

/// PrivacyClosureCopyView
///
/// Properties:
/// * [store]
/// * [state]
/// * [lawfulExceptionRef]
@BuiltValue()
abstract class PrivacyClosureCopyView
    implements Built<PrivacyClosureCopyView, PrivacyClosureCopyViewBuilder> {
  @BuiltValueField(wireName: r'store')
  String get store;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'lawful_exception_ref')
  String? get lawfulExceptionRef;

  PrivacyClosureCopyView._();

  factory PrivacyClosureCopyView([
    void updates(PrivacyClosureCopyViewBuilder b),
  ]) = _$PrivacyClosureCopyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyClosureCopyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyClosureCopyView> get serializer =>
      _$PrivacyClosureCopyViewSerializer();
}

class _$PrivacyClosureCopyViewSerializer
    implements PrimitiveSerializer<PrivacyClosureCopyView> {
  @override
  final Iterable<Type> types = const [
    PrivacyClosureCopyView,
    _$PrivacyClosureCopyView,
  ];

  @override
  final String wireName = r'PrivacyClosureCopyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyClosureCopyView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'store';
    yield serializers.serialize(
      object.store,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'lawful_exception_ref';
    yield object.lawfulExceptionRef == null
        ? null
        : serializers.serialize(
            object.lawfulExceptionRef,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyClosureCopyView object, {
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
    required PrivacyClosureCopyViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'store':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.store = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'lawful_exception_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.lawfulExceptionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyClosureCopyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyClosureCopyViewBuilder();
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
