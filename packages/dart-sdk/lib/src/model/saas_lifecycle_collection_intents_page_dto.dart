//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_collection_intent_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_collection_intents_page_dto.g.dart';

/// SaasLifecycleCollectionIntentsPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class SaasLifecycleCollectionIntentsPageDto
    implements
        Built<
          SaasLifecycleCollectionIntentsPageDto,
          SaasLifecycleCollectionIntentsPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<SaasLifecycleCollectionIntentRowDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  SaasLifecycleCollectionIntentsPageDto._();

  factory SaasLifecycleCollectionIntentsPageDto([
    void updates(SaasLifecycleCollectionIntentsPageDtoBuilder b),
  ]) = _$SaasLifecycleCollectionIntentsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleCollectionIntentsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleCollectionIntentsPageDto> get serializer =>
      _$SaasLifecycleCollectionIntentsPageDtoSerializer();
}

class _$SaasLifecycleCollectionIntentsPageDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleCollectionIntentsPageDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleCollectionIntentsPageDto,
    _$SaasLifecycleCollectionIntentsPageDto,
  ];

  @override
  final String wireName = r'SaasLifecycleCollectionIntentsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleCollectionIntentsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(SaasLifecycleCollectionIntentRowDto),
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
    SaasLifecycleCollectionIntentsPageDto object, {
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
    required SaasLifecycleCollectionIntentsPageDtoBuilder result,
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
                      FullType(SaasLifecycleCollectionIntentRowDto),
                    ]),
                  )
                  as BuiltList<SaasLifecycleCollectionIntentRowDto>;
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
  SaasLifecycleCollectionIntentsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleCollectionIntentsPageDtoBuilder();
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
