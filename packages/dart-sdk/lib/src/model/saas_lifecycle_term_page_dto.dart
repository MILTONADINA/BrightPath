//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/saas_lifecycle_term_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_term_page_dto.g.dart';

/// SaasLifecycleTermPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor] - Last term_no
@BuiltValue()
abstract class SaasLifecycleTermPageDto
    implements
        Built<SaasLifecycleTermPageDto, SaasLifecycleTermPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SaasLifecycleTermViewDto> get data;

  /// Last term_no
  @BuiltValueField(wireName: r'next_cursor')
  num? get nextCursor;

  SaasLifecycleTermPageDto._();

  factory SaasLifecycleTermPageDto([
    void updates(SaasLifecycleTermPageDtoBuilder b),
  ]) = _$SaasLifecycleTermPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleTermPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleTermPageDto> get serializer =>
      _$SaasLifecycleTermPageDtoSerializer();
}

class _$SaasLifecycleTermPageDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleTermPageDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleTermPageDto,
    _$SaasLifecycleTermPageDto,
  ];

  @override
  final String wireName = r'SaasLifecycleTermPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleTermPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(SaasLifecycleTermViewDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleTermPageDto object, {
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
    required SaasLifecycleTermPageDtoBuilder result,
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
                      FullType(SaasLifecycleTermViewDto),
                    ]),
                  )
                  as BuiltList<SaasLifecycleTermViewDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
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
  SaasLifecycleTermPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleTermPageDtoBuilder();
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
