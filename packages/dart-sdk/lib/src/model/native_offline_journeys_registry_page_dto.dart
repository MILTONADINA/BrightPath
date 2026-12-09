//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/native_offline_journeys_registry_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_offline_journeys_registry_page_dto.g.dart';

/// NativeOfflineJourneysRegistryPageDto
///
/// Properties:
/// * [envelopeVersion]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class NativeOfflineJourneysRegistryPageDto
    implements
        Built<
          NativeOfflineJourneysRegistryPageDto,
          NativeOfflineJourneysRegistryPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'envelope_version')
  num get envelopeVersion;

  @BuiltValueField(wireName: r'items')
  BuiltList<NativeOfflineJourneysRegistryEntryDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  NativeOfflineJourneysRegistryPageDto._();

  factory NativeOfflineJourneysRegistryPageDto([
    void updates(NativeOfflineJourneysRegistryPageDtoBuilder b),
  ]) = _$NativeOfflineJourneysRegistryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeOfflineJourneysRegistryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeOfflineJourneysRegistryPageDto> get serializer =>
      _$NativeOfflineJourneysRegistryPageDtoSerializer();
}

class _$NativeOfflineJourneysRegistryPageDtoSerializer
    implements PrimitiveSerializer<NativeOfflineJourneysRegistryPageDto> {
  @override
  final Iterable<Type> types = const [
    NativeOfflineJourneysRegistryPageDto,
    _$NativeOfflineJourneysRegistryPageDto,
  ];

  @override
  final String wireName = r'NativeOfflineJourneysRegistryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeOfflineJourneysRegistryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'envelope_version';
    yield serializers.serialize(
      object.envelopeVersion,
      specifiedType: const FullType(num),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(NativeOfflineJourneysRegistryEntryDto),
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
    NativeOfflineJourneysRegistryPageDto object, {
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
    required NativeOfflineJourneysRegistryPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'envelope_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.envelopeVersion = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(NativeOfflineJourneysRegistryEntryDto),
                    ]),
                  )
                  as BuiltList<NativeOfflineJourneysRegistryEntryDto>;
          result.items.replace(valueDes);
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
  NativeOfflineJourneysRegistryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeOfflineJourneysRegistryPageDtoBuilder();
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
