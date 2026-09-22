//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/bulk_import_organization_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_import_organizations_response_dto.g.dart';

/// BulkImportOrganizationsResponseDto
///
/// Properties:
/// * [organizations]
/// * [hasMore]
@BuiltValue()
abstract class BulkImportOrganizationsResponseDto
    implements
        Built<
          BulkImportOrganizationsResponseDto,
          BulkImportOrganizationsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'organizations')
  BuiltList<BulkImportOrganizationDto> get organizations;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  BulkImportOrganizationsResponseDto._();

  factory BulkImportOrganizationsResponseDto([
    void updates(BulkImportOrganizationsResponseDtoBuilder b),
  ]) = _$BulkImportOrganizationsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportOrganizationsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportOrganizationsResponseDto> get serializer =>
      _$BulkImportOrganizationsResponseDtoSerializer();
}

class _$BulkImportOrganizationsResponseDtoSerializer
    implements PrimitiveSerializer<BulkImportOrganizationsResponseDto> {
  @override
  final Iterable<Type> types = const [
    BulkImportOrganizationsResponseDto,
    _$BulkImportOrganizationsResponseDto,
  ];

  @override
  final String wireName = r'BulkImportOrganizationsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportOrganizationsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizations';
    yield serializers.serialize(
      object.organizations,
      specifiedType: const FullType(BuiltList, [
        FullType(BulkImportOrganizationDto),
      ]),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkImportOrganizationsResponseDto object, {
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
    required BulkImportOrganizationsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BulkImportOrganizationDto),
                    ]),
                  )
                  as BuiltList<BulkImportOrganizationDto>;
          result.organizations.replace(valueDes);
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkImportOrganizationsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportOrganizationsResponseDtoBuilder();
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
