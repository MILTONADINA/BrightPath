//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/provider_sandbox_record_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_sandbox_record_page_view.g.dart';

/// ProviderSandboxRecordPageView
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class ProviderSandboxRecordPageView
    implements
        Built<
          ProviderSandboxRecordPageView,
          ProviderSandboxRecordPageViewBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<ProviderSandboxRecordView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ProviderSandboxRecordPageView._();

  factory ProviderSandboxRecordPageView([
    void updates(ProviderSandboxRecordPageViewBuilder b),
  ]) = _$ProviderSandboxRecordPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderSandboxRecordPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderSandboxRecordPageView> get serializer =>
      _$ProviderSandboxRecordPageViewSerializer();
}

class _$ProviderSandboxRecordPageViewSerializer
    implements PrimitiveSerializer<ProviderSandboxRecordPageView> {
  @override
  final Iterable<Type> types = const [
    ProviderSandboxRecordPageView,
    _$ProviderSandboxRecordPageView,
  ];

  @override
  final String wireName = r'ProviderSandboxRecordPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderSandboxRecordPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderSandboxRecordView),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderSandboxRecordPageView object, {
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
    required ProviderSandboxRecordPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderSandboxRecordView),
                    ]),
                  )
                  as BuiltList<ProviderSandboxRecordView>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderSandboxRecordPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderSandboxRecordPageViewBuilder();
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
